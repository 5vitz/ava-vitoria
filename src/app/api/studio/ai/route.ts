import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_VISUAL_PROMPT_V2, VisualPromptV2 } from '@/lib/artworks';
import { requireAdminSession } from '@/lib/adminAuth';
import { searchPublicReferences } from '@/lib/studio/ai/studioAiSearch';
import {
  analyzeImageToVisualPromptV2,
  detectImageMimeType,
  generateImageWithGemini,
  loadImageBuffer,
  refineWritingPromptWithChat,
  synthesizeEnglishPrompt,
} from '@/lib/studio/ai/studioAiGemini';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;

  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'search';

  if (action === 'search') {
    const term = searchParams.get('term') || 'op art geometric minimalism';
    const limit = Number(searchParams.get('limit') || '24');
    const page = Number(searchParams.get('page') || '1');
    const result = await searchPublicReferences(term, page, limit);
    return NextResponse.json({
      success: true,
      page,
      limit,
      ...result,
    });
  }

  if (action === 'task_status') {
    return NextResponse.json({
      success: true,
      status: 'COMPLETED',
      message: 'Motor 100% Gemini opera de forma síncrona (sem polling assíncrono).',
    });
  }

  return NextResponse.json({ success: false, error: 'Ação GET inválida' }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;

  try {
    const body = await req.json();
    const { action } = body;

    // 1. Leitura Visual v2 (8 blocos visuais puros + tipografia opcional)
    if (action === 'DECOMPOSE_REFERENCE_TO_VISUAL_V2') {
      const {
        referenceUrl,
        referenceTitle = 'Arte de Referência',
        subjectCategory = 'GEOMETRIC',
        focusContext = '',
      } = body;

      if (!referenceUrl) {
        return NextResponse.json(
          { success: false, error: 'Informe a URL ou caminho da Imagem de Referência.' },
          { status: 400 }
        );
      }

      let refImageBuffer: Buffer | null = null;
      try {
        refImageBuffer = await loadImageBuffer(String(referenceUrl));
      } catch (err) {
        console.warn('Falha ao baixar referência para leitura V2:', err);
      }

      const cleanTitle = String(referenceTitle || 'Composição Visual')
        .replace(/[^\w\sÀ-ÿ,-]/g, '')
        .trim();

      let visualPromptV2: VisualPromptV2 | null = null;
      let visionSource: 'GEMINI_VISION' | 'FALLBACK_TEMPLATE' = 'FALLBACK_TEMPLATE';

      if (refImageBuffer) {
        visualPromptV2 = await analyzeImageToVisualPromptV2(
          refImageBuffer,
          String(subjectCategory),
          String(focusContext || '')
        );
        if (visualPromptV2) visionSource = 'GEMINI_VISION';
      }

      if (!visualPromptV2) {
        visualPromptV2 = {
          ...DEFAULT_VISUAL_PROMPT_V2,
          subject: {
            ...DEFAULT_VISUAL_PROMPT_V2.subject,
            main_element: cleanTitle || DEFAULT_VISUAL_PROMPT_V2.subject.main_element,
          },
          typography:
            subjectCategory === 'TYPOGRAPHY'
              ? {
                  exact_text: cleanTitle,
                  lettering_style: 'Tipografia editorial geométrica de alto contraste',
                  placement: 'Centralizado em bloco limpo',
                }
              : { exact_text: '', lettering_style: '', placement: '' },
        };
      }

      const hasVisibleText = Boolean(visualPromptV2.typography.exact_text.trim());
      const recommendedDisabledBlocks =
        subjectCategory === 'TYPOGRAPHY' || hasVisibleText ? [] : ['typography'];

      return NextResponse.json({
        success: true,
        visionSource,
        visualPromptV2,
        recommendedDisabledBlocks,
        message:
          visionSource === 'GEMINI_VISION'
            ? 'Leitura Visual v2 (8 blocos puros) concluída via Gemini Vision!'
            : 'Leitura Visual v2 gerada em modo fallback limpo.',
      });
    }

    // 2. Geração e edição de imagem via Gemini Image
    if (action === 'GENERATE_IMAGE' || action === 'GENERATE_MYSTIC_IMAGE') {
      const {
        prompt,
        aspectRatio = 'traditional_3_4',
        structureReferenceUrl,
        editInstruction,
      } = body;

      if (!prompt) {
        return NextResponse.json(
          { success: false, error: 'Prompt compilado do JSON de Escrita é obrigatório.' },
          { status: 400 }
        );
      }

      const finalEnglishPrompt = await synthesizeEnglishPrompt(String(prompt));
      let refBuffer: Buffer | null = null;
      let refMime: string | undefined;

      if (structureReferenceUrl && typeof structureReferenceUrl === 'string') {
        try {
          refBuffer = await loadImageBuffer(structureReferenceUrl);
          refMime = detectImageMimeType(refBuffer);
        } catch {
          refBuffer = null;
        }
      }

      const fullPrompt =
        refBuffer && editInstruction
          ? `Edit the attached reference artwork strictly applying this creative adjustment: "${String(editInstruction).trim()}". Keep the artistic style and quality consistent with this full specification: ${finalEnglishPrompt}. Output ONLY the clean standalone artwork with no mockups, no t-shirts, no borders or watermarks.`
          : refBuffer
          ? `Using the attached image as visual inspiration, generate a refined standalone artwork matching this exact specification: ${finalEnglishPrompt}. Output ONLY the clean standalone artwork with no mockups, no t-shirts, no borders or watermarks.`
          : `Generate a high-definition standalone artwork matching this exact visual specification: ${finalEnglishPrompt}. Output ONLY the clean standalone artwork with generous margin so the subject is never cropped at the edges, no mockups, no t-shirts, no borders or watermarks.`;

      try {
        const result = await generateImageWithGemini({
          prompt: fullPrompt,
          aspectRatio,
          referenceImageBuffer: refBuffer,
          referenceMimeType: refMime,
        });

        return NextResponse.json({
          success: true,
          taskId: `gemini_${Date.now()}`,
          status: 'COMPLETED',
          dataUrl: `data:${result.mimeType};base64,${result.base64}`,
          modelUsed: result.modelUsed,
          endpointType: 'gemini-image',
          synthesizedPrompt: finalEnglishPrompt,
          message: `Arte gerada com Gemini (${result.modelUsed})!`,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao gerar imagem no Gemini.';
        return NextResponse.json({ success: false, error: message }, { status: 502 });
      }
    }

    // 3. Remover fundo via Gemini (isolamento chroma-key #FF00FF + recorte alpha no cliente)
    if (action === 'REMOVE_BACKGROUND') {
      const { imageUrl } = body;
      if (!imageUrl || typeof imageUrl !== 'string') {
        return NextResponse.json(
          { success: false, error: 'Informe a imagem para remover o fundo.' },
          { status: 400 }
        );
      }

      try {
        const buffer = await loadImageBuffer(imageUrl);
        const mimeType = detectImageMimeType(buffer);
        const result = await generateImageWithGemini({
          prompt:
            'Isolate the main foreground subject of this image with pixel-accurate edges on a completely flat, uniform, solid pure neon magenta chroma-key background (#FF00FF). Keep 100% of the subject appearance, colors, pose, feathers/details and lighting completely unchanged. Do NOT add any shadow, gradient, glow or vignette on the #FF00FF background.',
          aspectRatio: '3:4',
          referenceImageBuffer: buffer,
          referenceMimeType: mimeType,
        });

        return NextResponse.json({
          success: true,
          dataUrl: `data:${result.mimeType};base64,${result.base64}`,
          chromaKeyHex: '#FF00FF',
          modelUsed: result.modelUsed,
          message: `Isolamento de fundo concluído via Gemini (${result.modelUsed})!`,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Falha ao isolar fundo via Gemini.';
        return NextResponse.json({ success: false, error: message }, { status: 502 });
      }
    }

    // 4. Chat de reajuste criativo (Gemini Vision + atualização do JSON Visual v2)
    if (action === 'REFINE_WRITING_PROMPT_WITH_CHAT') {
      const { instruction, imageUrl, currentWritingPrompt } = body;
      const text = String(instruction || '').trim();
      if (!text) {
        return NextResponse.json(
          { success: false, error: 'Digite o ajuste desejado para a arte.' },
          { status: 400 }
        );
      }

      const result = await refineWritingPromptWithChat({
        instruction: text,
        imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
        currentWritingPrompt,
      });

      return NextResponse.json({
        success: true,
        ...result,
      });
    }

    return NextResponse.json({ success: false, error: 'Ação POST desconhecida' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno na rota Studio IA';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
