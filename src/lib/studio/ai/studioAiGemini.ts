/**
 * Motor Gemini IA do Studio Criativo AVA:
 * - Geração e edição de imagens (Gemini Image)
 * - Leitura Visual v2 (8 blocos visuais puros via Gemini Vision)
 * - Tradução fiel PT -> EN para geração de imagem
 * - Chat de reajuste criativo sobre JSON Visual v2
 * - Helpers de carregamento de imagem e detecção de MIME
 */

import fs from 'fs';
import path from 'path';
import { VisualPromptV2, DEFAULT_VISUAL_PROMPT_V2 } from '@/lib/artworks';

const GEMINI_IMAGE_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
  'gemini-3-pro-image',
];

const GEMINI_VISION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
];

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

export function detectImageMimeType(buffer: Buffer): string {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png';
  }
  if (buffer.length >= 4 && buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) {
    return 'image/webp';
  }
  return 'image/jpeg';
}

export async function loadImageBuffer(imageUrl: string): Promise<Buffer> {
  if (imageUrl.startsWith('data:image/')) {
    const base64Part = imageUrl.split(',')[1] || '';
    return Buffer.from(base64Part, 'base64');
  }

  if (imageUrl.startsWith('/api/media/')) {
    const safeName = path.basename(imageUrl.split('?')[0]);
    const mediaPath = path.join(process.cwd(), 'data', 'media-uploads', safeName);
    if (fs.existsSync(mediaPath)) {
      return fs.readFileSync(mediaPath);
    }
  }

  if (imageUrl.startsWith('/')) {
    const localPath = path.join(process.cwd(), 'public', imageUrl);
    if (fs.existsSync(localPath)) {
      return fs.readFileSync(localPath);
    }
  }

  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Falha ao baixar imagem de referência (${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

function mapAspectRatioToGemini(aspectRatio?: string): string {
  switch (aspectRatio) {
    case 'square_1_1':
    case '1:1':
      return '1:1';
    case 'social_story_9_16':
    case '9:16':
      return '9:16';
    case 'widescreen_16_9':
    case '16:9':
      return '16:9';
    case 'classic_4_3':
    case '4:3':
      return '4:3';
    case 'traditional_3_4':
    case '3:4':
    default:
      return '3:4';
  }
}

export async function generateImageWithGemini(params: {
  prompt: string;
  aspectRatio?: string;
  referenceImageBuffer?: Buffer | null;
  referenceMimeType?: string;
}): Promise<{ base64: string; mimeType: string; modelUsed: string }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const parts: Array<Record<string, unknown>> = [];
  if (params.referenceImageBuffer && params.referenceImageBuffer.length > 0) {
    parts.push({
      inline_data: {
        mime_type: params.referenceMimeType || detectImageMimeType(params.referenceImageBuffer),
        data: params.referenceImageBuffer.toString('base64'),
      },
    });
  }
  parts.push({ text: params.prompt });

  const geminiRatio = mapAspectRatioToGemini(params.aspectRatio);
  let lastError = 'Nenhum modelo Gemini Image respondeu com imagem.';

  for (const model of GEMINI_IMAGE_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
              imageConfig: { aspectRatio: geminiRatio },
            },
          }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastError = data?.error?.message || `Gemini Image (${model}) retornou HTTP ${res.status}`;
        continue;
      }

      const candidateParts = data?.candidates?.[0]?.content?.parts || [];
      for (const part of candidateParts) {
        const inline = part?.inlineData || part?.inline_data;
        if (inline?.data) {
          return {
            base64: String(inline.data),
            mimeType: String(inline.mimeType || inline.mime_type || 'image/png'),
            modelUsed: model,
          };
        }
      }
      lastError = `Gemini Image (${model}) retornou resposta sem imagem.`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
    }
  }

  throw new Error(lastError);
}

export async function analyzeImageToVisualPromptV2(
  imageBuffer: Buffer,
  category: string,
  focusText: string
): Promise<VisualPromptV2 | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey || !imageBuffer || imageBuffer.length === 0) return null;

  const mimeType = detectImageMimeType(imageBuffer);
  const base64Data = imageBuffer.toString('base64');

  const prompt = `Você é um Diretor de Arte e Fotógrafo Técnico analisando esta imagem de referência para gerar um JSON de Leitura Visual puro e objetivo (em português do Brasil).
REGRAS CRÍTICAS:
1. Descreva APENAS o que está fisicamente visível nos pixels da imagem, de forma concreta, visual e direta.
2. PROIBIDO usar palavras abstratas/poéticas ("atemporal", "conceito ontológico", "assinatura visual") e PROIBIDO mencionar camisetas, algodão, serigrafia, DPI ou gráfica.
3. PROIBIDO escrever frases negativas como "sem pessoas", "sem texto" ou "zero humanos" — se não houver texto na imagem, deixe os campos de typography como string vazia "".
4. Tipo de arte selecionado pelo usuário: ${category}.${focusText ? `\nContexto criativo (apenas referência, não invente o que não existe na imagem): ${focusText}` : ''}

Retorne APENAS um objeto JSON válido com EXATAMENTE esta estrutura:
{
  "style_and_medium": {
    "medium": "técnica visual exata observada",
    "art_movement": "estética ou movimento visual exato",
    "rendering_quality": "acabamento técnico visual"
  },
  "subject": {
    "main_element": "o que é exatamente o sujeito principal",
    "pose_and_orientation": "postura, ação, direção do olhar ou orientação espacial exata",
    "expression_or_mood": "expressão ou clima visual direto",
    "distinctive_details": "detalhes físicos marcantes e específicos visíveis nos pixels"
  },
  "composition": {
    "framing": "tipo de plano e enquadramento",
    "symmetry_and_balance": "simetria bilateral, radial ou equilíbrio assimétrico observado",
    "negative_space": "proporção aproximada e posição do espaço vazio ao redor do sujeito"
  },
  "camera_and_optics": {
    "viewpoint": "ângulo e perspectiva exatos",
    "lens_and_depth": "sensação de lente e profundidade de foco"
  },
  "lighting": {
    "direction_and_type": "direção e qualidade da luz",
    "shadows_and_contrast": "nível de contraste e comportamento das sombras e altas luzes"
  },
  "color_palette": {
    "dominant_colors": "cores predominantes reais com nomes claros (e HEX aproximado quando útil)",
    "accent_colors": "cores de acento pontuais (ou string vazia se monocromática)"
  },
  "textures_and_details": {
    "surface_finish": "texturas reais visíveis na superfície do sujeito",
    "line_precision": "qualidade de traços, contornos e definição das bordas"
  },
  "background": {
    "type": "descrição exata do fundo/cenário e cor predominante do fundo"
  },
  "typography": {
    "exact_text": "texto literalmente visível na imagem (ou string vazia se não houver texto)",
    "lettering_style": "estilo da letra se houver texto (ou string vazia)",
    "placement": "posição do texto se houver texto (ou string vazia)"
  }
}`;

  for (const model of GEMINI_VISION_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { inline_data: { mime_type: mimeType, data: base64Data } },
                  { text: prompt },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.15,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p?.text || '')
          .join('')
          .trim() || '';

      if (!rawText) continue;
      const cleanJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanJson);
      if (parsed && typeof parsed === 'object' && parsed.subject?.main_element) {
        return {
          style_and_medium: {
            medium: String(parsed.style_and_medium?.medium || ''),
            art_movement: String(parsed.style_and_medium?.art_movement || ''),
            rendering_quality: String(parsed.style_and_medium?.rendering_quality || ''),
          },
          subject: {
            main_element: String(parsed.subject?.main_element || ''),
            pose_and_orientation: String(parsed.subject?.pose_and_orientation || ''),
            expression_or_mood: String(parsed.subject?.expression_or_mood || ''),
            distinctive_details: String(parsed.subject?.distinctive_details || ''),
          },
          composition: {
            framing: String(parsed.composition?.framing || ''),
            symmetry_and_balance: String(parsed.composition?.symmetry_and_balance || ''),
            negative_space: String(parsed.composition?.negative_space || ''),
          },
          camera_and_optics: {
            viewpoint: String(parsed.camera_and_optics?.viewpoint || ''),
            lens_and_depth: String(parsed.camera_and_optics?.lens_and_depth || ''),
          },
          lighting: {
            direction_and_type: String(parsed.lighting?.direction_and_type || ''),
            shadows_and_contrast: String(parsed.lighting?.shadows_and_contrast || ''),
          },
          color_palette: {
            dominant_colors: String(parsed.color_palette?.dominant_colors || ''),
            accent_colors: String(parsed.color_palette?.accent_colors || ''),
          },
          textures_and_details: {
            surface_finish: String(parsed.textures_and_details?.surface_finish || ''),
            line_precision: String(parsed.textures_and_details?.line_precision || ''),
          },
          background: {
            type: String(parsed.background?.type || ''),
          },
          typography: {
            exact_text: String(parsed.typography?.exact_text || ''),
            lettering_style: String(parsed.typography?.lettering_style || ''),
            placement: String(parsed.typography?.placement || ''),
          },
        };
      }
    } catch (err) {
      console.warn(`Gemini Vision V2 (${model}) falhou na leitura da referência:`, err);
    }
  }
  return null;
}

export async function synthesizeEnglishPrompt(rawPrompt: string): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey || !rawPrompt.trim()) return rawPrompt;

  const systemInstruction = `You are a precision translator and prompt formatter for Gemini image generation models.
Translate the structured Portuguese visual specification below into ONE faithful, crystal-clear, affirmative English image prompt.

CRITICAL RULES:
1. FAITHFUL 1-TO-1 TRANSLATION: Preserve EVERY concrete visual detail the user wrote across all provided blocks — DO NOT summarize away, generalize, or drop specific details, poses, angles, colors, hex codes, or textures.
2. STRICT PRIORITY ORDER: Assemble the English sentences in this exact visual order:
   [style_and_medium] -> [subject] -> [composition] -> [camera_and_optics] -> [lighting] -> [color_palette] -> [textures_and_details] -> [background] -> [typography (only if provided)] -> [extra_directives (only if provided)].
3. STRICTLY AFFIRMATIVE: NEVER write negative phrases like "no humans", "without people", "no text", "no frame", "zero animals". Omit anything absent; describe only what MUST be drawn.
4. PURE ARTWORK ONLY: Never invent t-shirts, clothing mockups, fabric folds, or printing jargon unless explicitly requested inside [subject].
5. Output ONLY the final English prompt text, with no quotes, no markdown, no bullets, no bracket tags, and no explanations.`;

  for (const model of GEMINI_VISION_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemInstruction}\n\nSTRUCTURED SPECIFICATION:\n${rawPrompt}` }],
              },
            ],
            generationConfig: {
              temperature: 0.15,
              maxOutputTokens: 520,
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p?.text || '')
          .join('')
          .trim() || '';

      if (text.length >= 25) {
        return text.replace(/^["']|["']$/g, '').trim();
      }
    } catch (err) {
      console.warn(`Sintetizador Inglês (${model}) falhou, usando fallback:`, err);
    }
  }
  return rawPrompt;
}

export async function refineWritingPromptWithChat(params: {
  instruction: string;
  imageUrl?: string;
  currentWritingPrompt?: Partial<VisualPromptV2>;
}): Promise<{
  intent: 'REMOVE_BACKGROUND' | 'GRAYSCALE_HIGH_CONTRAST' | 'REGENERATE';
  updatedWritingPrompt?: VisualPromptV2;
  aiReply: string;
}> {
  const text = params.instruction.trim();
  const lower = text.toLowerCase();

  // Atalho cirúrgico para remoção pura de fundo
  const isPureBgRemoval =
    /^(por favor\s+)?(remov|tir|apag|limp)\w*\s+(o\s+)?(fundo|background)(\s+(da imagem|da arte|por favor))?[.!?]*$/i.test(
      lower
    );
  if (isPureBgRemoval) {
    return {
      intent: 'REMOVE_BACKGROUND',
      aiReply: 'Entendido! Acionando o recorte cirúrgico de fundo por Gemini IA na imagem atual...',
    };
  }

  // Atalho fiel para conversão P&B alto contraste no cliente (0% alucinação)
  const isPureBlackAndWhite =
    /(preto\s*(&|e)\s*branco|\bp&b\b|escala de cinza|monocrom|grayscale|black\s*(&|and)\s*white)/i.test(lower) &&
    lower.length < 75 &&
    !/(fundo|background|vestido|roupa|cabelo|adicione|coloque|mude a pose|troque|remova|tire)/i.test(lower);
  if (isPureBlackAndWhite) {
    return {
      intent: 'GRAYSCALE_HIGH_CONTRAST',
      aiReply:
        'Convertendo a imagem atual para Preto & Branco Alto Contraste preservando 100% da pose e transparência (novo SHA-256 calculado e versão anterior preservada em Recuperar Arte Salva)!',
    };
  }

  const basePrompt: VisualPromptV2 = {
    ...DEFAULT_VISUAL_PROMPT_V2,
    ...(params.currentWritingPrompt && typeof params.currentWritingPrompt === 'object'
      ? params.currentWritingPrompt
      : {}),
  };

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      intent: 'REGENERATE',
      updatedWritingPrompt: {
        ...basePrompt,
        subject: {
          ...basePrompt.subject,
          distinctive_details: `${basePrompt.subject.distinctive_details} | Ajuste solicitado: ${text}`,
        },
      },
      aiReply: `Apliquei seu ajuste ("${text}") no Prompt de Escrita e iniciei a nova geração (a arte anterior permanece salva em Recuperar Arte Salva).`,
    };
  }

  let imagePart: { inlineData: { mimeType: string; data: string } } | null = null;
  if (params.imageUrl) {
    try {
      const buffer = await loadImageBuffer(params.imageUrl);
      imagePart = {
        inlineData: {
          mimeType: detectImageMimeType(buffer),
          data: buffer.toString('base64'),
        },
      };
    } catch {
      imagePart = null;
    }
  }

  const systemPrompt = `Você é o Diretor de Arte Técnico da AVA Sem Limites.
O Diretor Criativo gerou uma imagem a partir do JSON Visual v2 abaixo e agora pediu um REAJUSTE pontual em português.

REGRAS ESTRITAS:
1. Preserve 100% da estrutura exata de objetos e subchaves do JSON ATUAL (não transforme objetos em strings!).
2. Preserve tudo que NÃO foi pedido para mudar e aplique com precisão cirúrgica o pedido do usuário nas subchaves adequadas.
3. Jamais adicione jargões de gráfica/tecido/DPI/camiseta. Descreva apenas elementos visuais puros.
4. Responda EXCLUSIVAMENTE em JSON válido com exatamente duas chaves:
{
  "updatedWritingPrompt": { ...mesma estrutura exata de chaves e subchaves do JSON ATUAL... },
  "summaryPt": "Resumo curto em 1 frase do que foi ajustado no Prompt de Escrita."
}

JSON ATUAL:
${JSON.stringify(basePrompt, null, 2)}

PEDIDO DO DIRETOR CRIATIVO:
"${text}"`;

  const parts: Array<Record<string, unknown>> = [{ text: systemPrompt }];
  if (imagePart) parts.push(imagePart);

  for (const modelName of GEMINI_VISION_MODELS) {
    try {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts }],
            generationConfig: {
              temperature: 0.35,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      if (!gRes.ok) continue;
      const gData = await gRes.json();
      const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed?.updatedWritingPrompt && typeof parsed.updatedWritingPrompt === 'object') {
        return {
          intent: 'REGENERATE',
          updatedWritingPrompt: {
            ...basePrompt,
            ...parsed.updatedWritingPrompt,
          },
          aiReply:
            parsed.summaryPt ||
            `Prompt de Escrita atualizado com "${text}". Gerando nova versão e novo SHA-256 (a anterior continua em Recuperar Arte Salva)!`,
        };
      }
    } catch {
      // tenta próximo modelo fallback
    }
  }

  return {
    intent: 'REGENERATE',
    updatedWritingPrompt: {
      ...basePrompt,
      subject: {
        ...basePrompt.subject,
        distinctive_details: `${basePrompt.subject.distinctive_details} | Ajuste direcionado: ${text}`,
      },
    },
    aiReply: `Apliquei "${text}" ao Prompt de Escrita e estou gerando a nova versão com novo SHA-256.`,
  };
}
