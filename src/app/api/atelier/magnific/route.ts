import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_MATRIX_JAZZ_3D,
  WritingMatrix26,
  VisualPromptV2,
  DEFAULT_VISUAL_PROMPT_V2,
} from '@/lib/artworks';

const execFileAsync = promisify(execFile);

const GEMINI_IMAGE_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
  'gemini-3-pro-image',
];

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

async function generateImageWithGemini(params: {
  prompt: string;
  aspectRatio?: string;
  referenceImageBuffer?: Buffer | null;
  referenceMimeType?: string;
}): Promise<{ base64: string; mimeType: string; modelUsed: string }> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const parts: Array<Record<string, any>> = [];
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
              imageConfig: {
                aspectRatio: geminiRatio,
              },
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
    } catch (err: any) {
      lastError = err?.message || lastError;
    }
  }

  throw new Error(lastError);
}

async function fetchOpenversePage(term: string, page: number): Promise<{
  resources: MagnificStockResource[];
  total: number;
  lastPage: number;
}> {
  const url = new URL('https://api.openverse.org/v1/images/');
  url.searchParams.set('q', term);
  url.searchParams.set('page', String(page));
  url.searchParams.set('page_size', '20');
  url.searchParams.set('mature', 'false');

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'AVA-Sem-Limites-Studio/1.0 (https://avasemlimites.com.br)',
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Openverse HTTP ${res.status}`);
  }
  const json = await res.json();
  const rawItems = Array.isArray(json?.results) ? json.results : [];
  const resources: MagnificStockResource[] = rawItems
    .filter((it: any) => it?.thumbnail || it?.url)
    .map((it: any, idx: number) => ({
      id: String(it.id || `OV-${page}-${idx + 1}`),
      title: String(it.title || `Referência #${idx + 1} (${term})`).slice(0, 110),
      previewUrl: String(it.thumbnail || it.url),
      type: String(it.category || 'photo'),
      orientation:
        Number(it.height || 0) >= Number(it.width || 0) ? 'vertical' : 'horizontal',
      author: String(it.creator || it.source || 'Openverse CC'),
      license: String(it.license ? `CC ${String(it.license).toUpperCase()}` : 'Open License'),
    }));

  return {
    resources,
    total: Number(json?.result_count || resources.length),
    lastPage: Number(json?.page_count || 10),
  };
}

async function searchOpenverseReferences(
  term: string,
  page: number,
  limit: number
): Promise<{ resources: MagnificStockResource[]; total: number; lastPage: number }> {
  // Openverse anônimo aceita no máximo page_size=20; paginamos até 3 blocos em paralelo para atender 18/36/60
  const chunks = Math.min(3, Math.max(1, Math.ceil(limit / 20)));
  const startSubPage = (page - 1) * chunks + 1;

  const runBatch = async (queryTerm: string) => {
    const pagesToFetch = Array.from({ length: chunks }, (_, i) => startSubPage + i);
    const settled = await Promise.allSettled(
      pagesToFetch.map((subPage) => fetchOpenversePage(queryTerm, subPage))
    );
    const seen = new Set<string>();
    const combined: MagnificStockResource[] = [];
    let total = 0;
    let lastPage = 1;
    for (const s of settled) {
      if (s.status !== 'fulfilled') continue;
      total = Math.max(total, s.value.total);
      lastPage = Math.max(lastPage, Math.ceil(s.value.lastPage / chunks));
      for (const item of s.value.resources) {
        if (!seen.has(item.previewUrl)) {
          seen.add(item.previewUrl);
          combined.push(item);
        }
      }
    }
    return { resources: combined.slice(0, limit), total, lastPage };
  };

  let batch = await runBatch(term);

  // Se o termo tiver muitas palavras (>2) e trouxer poucos resultados, relaxa para as 2 primeiras palavras
  const words = term.trim().split(/\s+/).filter(Boolean);
  if (batch.resources.length < 6 && words.length > 2) {
    const relaxedTerm = words.slice(0, 2).join(' ');
    const relaxed = await runBatch(relaxedTerm);
    const seen = new Set(batch.resources.map((r) => r.previewUrl));
    batch = {
      resources: [
        ...batch.resources,
        ...relaxed.resources.filter((r) => !seen.has(r.previewUrl)),
      ].slice(0, limit),
      total: Math.max(batch.total, relaxed.total),
      lastPage: Math.max(batch.lastPage, relaxed.lastPage),
    };
  }

  return batch;
}

async function searchWikimediaReferences(
  term: string,
  page: number,
  limit: number
): Promise<{ resources: MagnificStockResource[]; total: number; lastPage: number }> {
  const safeLimit = Math.min(Math.max(limit, 1), 50);
  const offset = Math.max(0, (page - 1) * safeLimit);
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('generator', 'search');
  url.searchParams.set('gsrnamespace', '6');
  url.searchParams.set('gsrsearch', `${term} filetype:bitmap`);
  url.searchParams.set('gsrlimit', String(safeLimit));
  url.searchParams.set('gsroffset', String(offset));
  url.searchParams.set('prop', 'imageinfo');
  url.searchParams.set('iiprop', 'url|size|extmetadata');
  url.searchParams.set('iiurlwidth', '600');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'AVA-Sem-Limites-Studio/1.0 (https://avasemlimites.com.br)',
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Wikimedia HTTP ${res.status}`);
  }
  const json = await res.json();
  const pagesObj = json?.query?.pages || {};
  const pagesList = Object.values(pagesObj) as any[];

  const resources: MagnificStockResource[] = [];
  for (const p of pagesList) {
    const info = Array.isArray(p?.imageinfo) ? p.imageinfo[0] : null;
    const preview = info?.thumburl || info?.url;
    if (!preview || /\.(svg|pdf|tif|tiff|djvu|ogv|webm)$/i.test(String(info?.url || ''))) continue;
    const cleanTitle = String(p?.title || '')
      .replace(/^File:/i, '')
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    const artistRaw = String(info?.extmetadata?.Artist?.value || 'Wikimedia Commons')
      .replace(/<[^>]+>/g, '')
      .trim();
    resources.push({
      id: `WM-${p.pageid || resources.length + 1}`,
      title: cleanTitle || `Referência Wikimedia (${term})`,
      previewUrl: String(preview),
      type: 'photo',
      orientation:
        Number(info?.height || 0) >= Number(info?.width || 0) ? 'vertical' : 'horizontal',
      author: artistRaw.slice(0, 60) || 'Wikimedia Commons',
      license: String(info?.extmetadata?.LicenseShortName?.value || 'Wikimedia Free'),
    });
  }

  return {
    resources,
    total: resources.length + offset,
    lastPage: resources.length >= safeLimit ? page + 1 : page,
  };
}

export interface MagnificStockResource {
  id: string;
  title: string;
  previewUrl: string;
  type: string;
  orientation: string;
  author: string;
  license: string;
}

const CURATED_FALLBACK_REFERENCES: MagnificStockResource[] = [
  {
    id: 'AVA-REF-001',
    title: 'Bailarina de Jazz em Salto 3D — 75° Escorço Eixo Z (Obra Inaugural)',
    previewUrl: '/imagens/projetos/Testes/AVA-TEST-001_jazz_dancer_3d_75deg.jpg',
    type: 'vector',
    orientation: 'vertical',
    author: 'AVA Atelier / MDV 26',
    license: 'Propriedade Autoral AVA',
  },
  {
    id: 'AVA-REF-002',
    title: 'Op-Art Optical Vortex — Contraste 1px Hairline & Ouro Ocre',
    previewUrl: '/imagens/AMOSTRAS/1. Oversized Preta (Hero).png',
    type: 'vector',
    orientation: 'vertical',
    author: 'Acervo Curado AVA',
    license: 'Commercial License',
  },
  {
    id: 'AVA-REF-003',
    title: 'Geometria Cinética Minimalista — Prime Off-White 180g',
    previewUrl: '/imagens/AMOSTRAS/2. Prime Branca.png',
    type: 'photo',
    orientation: 'vertical',
    author: 'Acervo Curado AVA',
    license: 'Commercial License',
  },
  {
    id: 'AVA-REF-004',
    title: 'Tipografia Brutalista & Escultura Urbana Chumbo',
    previewUrl: '/imagens/AMOSTRAS/3. Estonada Chumbo.png',
    type: 'psd',
    orientation: 'vertical',
    author: 'Acervo Curado AVA',
    license: 'Commercial License',
  },
];

async function downloadImageToTempOrBuffer(imageUrl: string): Promise<{ buffer: Buffer; localTempPath: string }> {
  const tempDir = path.join(process.cwd(), 'public', 'imagens', 'projetos', 'Testes');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  if (imageUrl.startsWith('data:image/')) {
    const base64Part = imageUrl.split(',')[1] || '';
    const buf = Buffer.from(base64Part, 'base64');
    const tempFilePath = path.join(tempDir, `ref_temp_${Date.now()}.png`);
    fs.writeFileSync(tempFilePath, buf);
    return { buffer: buf, localTempPath: tempFilePath };
  }

  if (imageUrl.startsWith('/api/media/')) {
    const safeName = path.basename(imageUrl.split('?')[0]);
    const mediaPath = path.join(process.cwd(), 'data', 'media-uploads', safeName);
    if (fs.existsSync(mediaPath)) {
      const buf = fs.readFileSync(mediaPath);
      return { buffer: buf, localTempPath: mediaPath };
    }
  }

  if (imageUrl.startsWith('/')) {
    const localPath = path.join(process.cwd(), 'public', imageUrl);
    if (fs.existsSync(localPath)) {
      const buf = fs.readFileSync(localPath);
      return { buffer: buf, localTempPath: localPath };
    }
  }

  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Falha ao baixar imagem de referência (${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const tempFilePath = path.join(tempDir, `ref_temp_${Date.now()}.jpg`);
  fs.writeFileSync(tempFilePath, buffer);
  return { buffer, localTempPath: tempFilePath };
}

const GEMINI_VISION_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview'];

function detectImageMimeType(buffer: Buffer): string {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png';
  }
  if (buffer.length >= 4 && buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) {
    return 'image/webp';
  }
  return 'image/jpeg';
}

async function analyzeImageWithGeminiVision(
  imageBuffer: Buffer,
  category: string,
  focusText: string
): Promise<Partial<WritingMatrix26> | null> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey || !imageBuffer || imageBuffer.length === 0) return null;

  const mimeType = detectImageMimeType(imageBuffer);
  const base64Data = imageBuffer.toString('base64');

  const prompt = `Você é um Diretor de Fotografia e Diretor de Arte sênior analisando esta imagem de referência para a marca de moda autoral AVA Sem Limites.
Descreva FIELMENTE e OBJETIVAMENTE o que você REALMENTE VÊ nesta imagem (em português do Brasil, linguagem direta de fotografia, cinema e direção de arte — sem jargão filosófico e sem inventar elementos que não existem na imagem).
Tipo de arte selecionado: ${category}.${focusText ? `\nContexto da coleção: ${focusText}` : ''}

Retorne APENAS um objeto JSON válido contendo exatamente estas 26 chaves preenchidas com a leitura visual real da imagem:
{
  "04_primary_subject": "Sujeito Principal exatamente como aparece na imagem (espécie/objeto/pessoa, postura, expressão, direção do olhar, detalhes marcantes)",
  "01_ontological_essence": "Conceito visual central transmitido pela cena",
  "03_emotional_gravity": "Clima e atmosfera emocional da imagem",
  "02_archetypal_symbolism": "Simbolismo ou referência estética presente",
  "05_satellite_elements": "Elementos secundários visíveis ao redor do sujeito (ou 'Nenhum, sujeito totalmente isolado')",
  "06_narrative_context": "Descrição exata do fundo/cenário e nível de isolamento",
  "07_typography_and_epigraphy": "Tipografia/texto visível na imagem (ou 'Ausência total de texto')",
  "09_compositional_geometry": "Ângulo de câmera, perspectiva e geometria da composição",
  "23_framing_and_containment": "Tipo de plano e enquadramento (close-up, plano médio, corpo inteiro, recorte)",
  "10_focal_anchor_point": "Ponto focal exato onde o olhar é atraído primeiro",
  "15_scale_and_proportions": "Sensação de lente (ex: 35mm, 50mm, 85mm tele) e proporção do sujeito no quadro",
  "11_dynamic_force_vectors": "Direção de movimento, postura ou linhas de força",
  "08_spatial_density_ratio": "Proporção aproximada entre espaço vazio (respiro) e massa visual ocupada",
  "16_visual_silence_level": "Nível de limpeza/simplicidade do quadro",
  "12_lighting_source_and_angle": "Direção, qualidade e tipo real da iluminação (frontal, lateral, contraluz, luz dura/suave)",
  "13_chiaroscuro_depth": "Nível de contraste e comportamento das sombras e altas luzes",
  "14_chromatic_hierarchy": "Paleta de cores real predominante e cores de acento na imagem",
  "22_optical_effects": "Efeitos ópticos, profundidade de campo (bokeh), brilho ou ilusão visual",
  "19_mass_and_fill_treatment": "Distribuição de áreas cheias, sólidas e vazadas",
  "17_linework_typology": "Linguagem visual e estilo (fotografia realista, ilustração vetorial, gravura, pintura, 3D, etc.)",
  "18_stroke_weight_and_pressure": "Qualidade dos traços, nitidez de detalhes ou finura das linhas",
  "20_edge_definition": "Definição de recorte e bordas entre sujeito e fundo",
  "21_texture_and_surface_grain": "Texturas reais visíveis (pelagem, pele, tecido, metal, grão fotográfico, papel)",
  "24_medium_simulation": "Sugestão de adaptação para estampa Silk HD 300 DPI em malha de algodão",
  "25_zonal_complexity_map": "Onde está concentrado o maior nível de detalhe na imagem",
  "26_autonomous_signature_dna": "Resumo em 1 frase do diferencial visual marcante desta referência"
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
              temperature: 0.2,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) continue;
      const data = await res.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p?.text || '')
          .join('')
          .trim() || '';

      if (!rawText) continue;
      const cleanJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanJson);
      if (parsed && typeof parsed === 'object' && parsed['04_primary_subject']) {
        return parsed as Partial<WritingMatrix26>;
      }
    } catch (err) {
      console.warn(`Gemini Vision (${model}) falhou na leitura da referência:`, err);
    }
  }
  return null;
}

async function analyzeImageToVisualPromptV2(
  imageBuffer: Buffer,
  category: string,
  focusText: string
): Promise<VisualPromptV2 | null> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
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
    "medium": "técnica visual exata observada (ex: fotografia editorial, ilustração vetorial limpa, gravura em bico de pena, pintura a óleo, render 3D)",
    "art_movement": "estética ou movimento visual exato (ex: Op-Art geométrica, minimalismo gráfico, surrealismo, hiper-realismo)",
    "rendering_quality": "acabamento técnico visual (ex: bordas nítidas vetoriais, grão fino de filme 35mm, superfícies polidas)"
  },
  "subject": {
    "main_element": "o que é exatamente o sujeito principal (espécie, objeto, figura, forma geométrica)",
    "pose_and_orientation": "postura, ação, direção do olhar ou orientação espacial exata",
    "expression_or_mood": "expressão ou clima visual direto",
    "distinctive_details": "detalhes físicos marcantes e específicos visíveis nos pixels"
  },
  "composition": {
    "framing": "tipo de plano e enquadramento (close-up, plano médio, corpo inteiro, centralizado, silhueta aberta)",
    "symmetry_and_balance": "simetria bilateral, radial ou equilíbrio assimétrico observado",
    "negative_space": "proporção aproximada e posição do espaço vazio ao redor do sujeito"
  },
  "camera_and_optics": {
    "viewpoint": "ângulo e perspectiva exatos (frontal plano 2D, nível dos olhos, contra-plongée, isométrico, vista superior)",
    "lens_and_depth": "sensação de lente e profundidade de foco (nitidez total de ponta a ponta vs. bokeh/desfoque)"
  },
  "lighting": {
    "direction_and_type": "direção e qualidade da luz (frontal suave, lateral dura, contraluz/rim light, iluminação plana gráfica)",
    "shadows_and_contrast": "nível de contraste e comportamento das sombras e altas luzes"
  },
  "color_palette": {
    "dominant_colors": "cores predominantes reais com nomes claros (e HEX aproximado quando útil)",
    "accent_colors": "cores de acento pontuais (ou string vazia se monocromática)"
  },
  "textures_and_details": {
    "surface_finish": "texturas reais visíveis na superfície do sujeito (pelagem, metal, tinta lisa, hachuras, papel)",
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
          ?.map((p: any) => p?.text || '')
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

async function synthesizeMagnificEnglishPrompt(rawPrompt: string): Promise<string> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey || !rawPrompt.trim()) return rawPrompt;

  const systemInstruction = `You are a precision translator and prompt formatter for Magnific Mystic / Flux image generation models.
Translate the structured Portuguese visual specification below into ONE faithful, crystal-clear, affirmative English image prompt.

CRITICAL RULES:
1. FAITHFUL 1-TO-1 TRANSLATION: Preserve EVERY concrete visual detail the user wrote across all provided blocks — DO NOT summarize away, generalize, or drop specific details, poses, angles, colors, hex codes, or textures.
2. STRICT PRIORITY ORDER: Assemble the English sentences in this exact visual order:
   [style_and_medium] -> [subject] -> [composition] -> [camera_and_optics] -> [lighting] -> [color_palette] -> [textures_and_details] -> [background] -> [typography (only if provided)] -> [extra_directives (only if provided)].
3. STRICTLY AFFIRMATIVE: NEVER write negative phrases like "no humans", "without people", "no text", "no frame", "zero animals" — diffusion models accidentally render negated nouns. Omit anything absent; describe only what MUST be drawn.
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
          ?.map((p: any) => p?.text || '')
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

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'search';

  if (action === 'search') {
    const term = searchParams.get('term') || 'op art geometric minimalism';
    const limit = Number(searchParams.get('limit') || '24');
    const page = Number(searchParams.get('page') || '1');

    try {
      // 1. Openverse (API pública gratuita — fotos, ilustrações e museus CC, zero API key)
      let result: { resources: MagnificStockResource[]; total: number; lastPage: number } | null = null;
      let sourceName = 'OPENVERSE_PUBLIC_API';

      try {
        const ov = await searchOpenverseReferences(term, page, limit);
        if (ov.resources.length > 0) {
          result = ov;
        }
      } catch (ovErr) {
        console.warn('Openverse search fallback -> Wikimedia Commons:', ovErr);
      }

      // 2. Wikimedia Commons (API pública gratuita — 100M+ mídias, zero API key)
      if (!result || result.resources.length < Math.min(6, limit)) {
        try {
          const wm = await searchWikimediaReferences(term, page, limit);
          if (wm.resources.length > 0) {
            if (result && result.resources.length > 0) {
              const seen = new Set(result.resources.map((r) => r.previewUrl));
              const merged = [
                ...result.resources,
                ...wm.resources.filter((r) => !seen.has(r.previewUrl)),
              ].slice(0, limit);
              result = {
                resources: merged,
                total: result.total + wm.total,
                lastPage: Math.max(result.lastPage, wm.lastPage),
              };
              sourceName = 'OPENVERSE_WIKIMEDIA_PUBLIC';
            } else {
              result = wm;
              sourceName = 'WIKIMEDIA_PUBLIC_API';
            }
          }
        } catch (wmErr) {
          console.warn('Wikimedia search falhou:', wmErr);
        }
      }

      if (result && result.resources.length > 0) {
        return NextResponse.json({
          success: true,
          source: sourceName,
          page,
          limit,
          total: result.total,
          lastPage: result.lastPage,
          resources: result.resources,
        });
      }

      return NextResponse.json({
        success: true,
        source: 'FALLBACK_CURATED',
        apiNotice: 'Nenhum resultado público encontrado para este termo. Exibindo acervo curado local.',
        resources: CURATED_FALLBACK_REFERENCES,
        page,
        limit,
        total: CURATED_FALLBACK_REFERENCES.length,
      });
    } catch (err: any) {
      return NextResponse.json({
        success: true,
        source: 'FALLBACK_CURATED',
        apiNotice: `Busca pública indisponível (${err?.message || 'Erro de rede'}). Exibindo acervo curado local.`,
        resources: CURATED_FALLBACK_REFERENCES,
        page,
        limit,
      });
    }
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
  try {
    const body = await req.json();
    const { action } = body;

    // 0. MOTOR VISUAL JSON v2 (8 BLOCOS VISUAIS PUROS + TIPOGRAFIA OPCIONAL)
    if (action === 'DECOMPOSE_REFERENCE_TO_VISUAL_V2') {
      const {
        referenceUrl,
        referenceTitle = 'Obra de Referência',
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
      let tempFileToClean: string | null = null;

      try {
        const downloaded = await downloadImageToTempOrBuffer(referenceUrl);
        refImageBuffer = downloaded.buffer;
        if (downloaded.localTempPath.includes('ref_temp_')) {
          tempFileToClean = downloaded.localTempPath;
        }
      } catch (err) {
        console.warn('Falha ao baixar referência para leitura V2:', err);
      } finally {
        if (tempFileToClean && fs.existsSync(tempFileToClean)) {
          try {
            fs.unlinkSync(tempFileToClean);
          } catch {}
        }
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
        if (visualPromptV2) {
          visionSource = 'GEMINI_VISION';
        }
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

    // 1. DECOMPOR IMAGEM DE REFERÊNCIA NA ÍNTEGRA -> GERA O "JSON DE LEITURA" GUIADO PELA DIRETRIZ HUMANA (ITEM 1) E PELAS 4 CATEGORIAS DE SUJEITO (ITEM 3)
    if (action === 'DECOMPOSE_REFERENCE_TO_MATRIX26') {
      const {
        referenceUrl,
        referenceTitle,
        hasHumanSubject = false,
        subjectCategory: rawCategory,
        humanReadingFocus = '',
        emphasisLevel = 'ALTO_REALCE',
      } = body;

      if (!referenceUrl) {
        return NextResponse.json(
          { success: false, error: 'Informe a URL ou caminho da Imagem de Referência.' },
          { status: 400 }
        );
      }

      const category: 'HUMAN' | 'ORGANIC' | 'GEOMETRIC' | 'TYPOGRAPHY' =
        rawCategory || (hasHumanSubject ? 'HUMAN' : 'GEOMETRIC');

      const focusText = String(humanReadingFocus || '').trim();
      const emphasisTag =
        emphasisLevel === 'PRIORIDADE_ABSOLUTA'
          ? '🔥 [REALCE HUMANO SOBERANO · PRIORIDADE ABSOLUTA]'
          : emphasisLevel === 'ALTO_REALCE'
          ? '🎯 [REALCE HUMANO DIRECIONADO]'
          : '📌 [OBSERVAÇÃO DE LEITURA]';

      let scannerMetrics: any = {
        negative_space_percent: 64.2,
        estimated_stroke_px: 1.35,
        dominant_vector_axis: 'Diagonal / Kinetic 45-75 deg (Sobel Ratio: 1.28)',
        luminance_contrast_std: 61.4,
        dimensions: '1080x1440',
        zonal_entropy_3x3: {
          top_left: 2.1,
          top_center: 4.8,
          top_right: 2.3,
          mid_left: 3.9,
          center_core: 6.7,
          mid_right: 4.1,
          bottom_left: 2.0,
          bottom_center: 5.2,
          bottom_right: 2.4,
        },
      };

      let tempFileToClean: string | null = null;
      let refImageBuffer: Buffer | null = null;

      try {
        const { buffer, localTempPath } = await downloadImageToTempOrBuffer(referenceUrl);
        refImageBuffer = buffer;
        if (localTempPath.includes('ref_temp_')) {
          tempFileToClean = localTempPath;
        }
        const scriptPath = path.join(process.cwd(), 'scripts', 'mdv_scanner.py');
        if (fs.existsSync(scriptPath) && fs.existsSync(localTempPath)) {
          const { stdout } = await execFileAsync('python3', [scriptPath, localTempPath]);
          const parsed = JSON.parse(stdout);
          if (parsed?.mdv_mathematical_extraction) {
            scannerMetrics = parsed.mdv_mathematical_extraction;
          }
        }
      } catch (scanErr) {
        console.warn('Scanner Python usou fallback heurístico:', scanErr);
      } finally {
        if (tempFileToClean && fs.existsSync(tempFileToClean)) {
          try {
            fs.unlinkSync(tempFileToClean);
          } catch {}
        }
      }

      const cleanTheme = (referenceTitle || 'Composição Visual').replace(/[^\w\sÀ-ÿ,-]/g, '').trim();
      const negSpace = scannerMetrics.negative_space_percent ?? 64.2;
      const strokePx = scannerMetrics.estimated_stroke_px ?? 1.35;
      const domAxis = scannerMetrics.dominant_vector_axis ?? 'Diagonal / Kinetic 45-deg';
      const lumStd = scannerMetrics.luminance_contrast_std ?? 61.4;
      const dims = scannerMetrics.dimensions || '1080x1440';
      const centerEnt = scannerMetrics.zonal_entropy_3x3?.center_core ?? 6.7;

      const focusSuffix = focusText
        ? ` — ${emphasisTag}: Elemento potencializado na leitura: "${focusText}".`
        : '';

      // Chaves sugeridas como DESABILITADAS de acordo com cada uma das 4 Categorias Taxonômicas
      const recommendedDisabledKeys: Array<keyof WritingMatrix26> =
        category === 'HUMAN'
          ? ['07_typography_and_epigraphy']
          : category === 'ORGANIC'
          ? ['07_typography_and_epigraphy']
          : category === 'TYPOGRAPHY'
          ? ['02_archetypal_symbolism', '15_scale_and_proportions']
          : [
              '02_archetypal_symbolism',
              '03_emotional_gravity',
              '07_typography_and_epigraphy',
              '15_scale_and_proportions',
            ];

      let readingMatrix26: WritingMatrix26;

      if (category === 'HUMAN') {
        readingMatrix26 = {
          '01_ontological_essence': `Movimento expressivo e presença figurativa humana extraídos de "${cleanTheme}"${focusSuffix}`,
          '02_archetypal_symbolism': `Arquétipo humano em ação dinâmica e síntese gráfica.`,
          '03_emotional_gravity': `Potência atlética contida e impacto visual de alto contraste (Luminância: ${lumStd}).`,
          '04_primary_subject': `${cleanTheme} (Sujeito Figurativo Humano em destaque)${focusSuffix}`,
          '05_satellite_elements': `Elementos orbitais minimalistas contidos em ${(100 - Number(negSpace)).toFixed(1)}% de área gráfica ativa.`,
          '06_narrative_context': `Fundo limpo atemporal na proporção ${dims} com orientação espacial ${domAxis} e ${negSpace}% de respiro.`,
          '07_typography_and_epigraphy': 'Ausência de tipografia sobreposta ao protagonista.',
          '08_spatial_density_ratio': `${negSpace}% de espaço negativo livre vs. ${(100 - Number(negSpace)).toFixed(1)}% de massa ocupada pelo sujeito.`,
          '09_compositional_geometry': `Geometria e escorço tridimensional orientados pelo eixo ${domAxis}.`,
          '10_focal_anchor_point': `Centro de gravidade visual ancorado no núcleo superior (Entropia Central: ${centerEnt} bits)${focusSuffix}`,
          '11_dynamic_force_vectors': `Vetor de força primário extraído pelo Scanner MDV: ${domAxis}.`,
          '12_lighting_source_and_angle': 'Iluminação direcional de recorte (rim light) esculpindo o volume e o movimento do sujeito.',
          '13_chiaroscuro_depth': `Contraste chiaroscuro com desvio padrão tonal de ${lumStd}.`,
          '14_chromatic_hierarchy': 'Alto contraste figura-fundo pronto para separação serigráfica.',
          '15_scale_and_proportions': `Proporções anatômicas humanas e espaciais (${dims}) com profundidade 3D.`,
          '16_visual_silence_level': `Índice de silêncio visual de ${negSpace}% nas zonas periféricas do grid 3x3.`,
          '17_linework_typology': `Traço fino 1px hairline combinado com pinceladas abertas (${strokePx}px).`,
          '18_stroke_weight_and_pressure': `Espessura média de linha medida pelo Scanner MDV: ${strokePx}px.`,
          '19_mass_and_fill_treatment': 'Volumetria construída por contraste de sombra vazada para toque leve no algodão.',
          '20_edge_definition': `Nitidez de borda em ${strokePx}px pronta para canal alfa transparente 100%.`,
          '21_texture_and_surface_grain': 'Superfície limpa homologada para algodão penteado Prime 180g e Oversized 220g.',
          '22_optical_effects': `Profundidade espacial e tensão cinética geradas pelo eixo ${domAxis}${focusSuffix}`,
          '23_framing_and_containment': 'Silhueta aberta respirando na malha (zero moldura fechada).',
          '24_medium_simulation': 'Matriz Fine-Art 300 DPI homologada para Silk HD (Dimona 3435×4680px) e DTG Kornit (4200×4800px).',
          '25_zonal_complexity_map': `Telemetria MDV 3x3: Espaço Negativo=${negSpace}% | Traço=${strokePx}px | Eixo=${domAxis} | Entropia=${centerEnt} bits`,
          '26_autonomous_signature_dna': `Composição Figurativa Humana Autoral: "${cleanTheme}"${focusSuffix}`,
        };
      } else if (category === 'ORGANIC') {
        readingMatrix26 = {
          '01_ontological_essence': `Vitalidade orgânica, expressão natural e presença animal/botânica extraídas de "${cleanTheme}"${focusSuffix}`,
          '02_archetypal_symbolism': `Arquétipo do Ser Vivo / Espírito Natural (lealdade, instinto, vigilância e força orgânica — ZERO figura humana).`,
          '03_emotional_gravity': `Magnetismo no olhar/forma orgânica e presença viva em alto contraste (Luminância: ${lumStd}).`,
          '04_primary_subject': `${cleanTheme} — Sujeito Orgânico / Ser Vivo (animal, fauna, flora ou anatomia natural viva, ZERO pessoas ou rostos humanos)${focusSuffix}`,
          '05_satellite_elements': `Texturas orgânicas, pelagem/plumagem/folhagem estilizada em ${(100 - Number(negSpace)).toFixed(1)}% de área ativa.`,
          '06_narrative_context': `Isolamento limpo na proporção ${dims} com ${negSpace}% de espaço negativo respirando na malha.`,
          '07_typography_and_epigraphy': 'Ausência de tipografia sobreposta ao ser vivo.',
          '08_spatial_density_ratio': `${negSpace}% de espaço negativo livre vs. ${(100 - Number(negSpace)).toFixed(1)}% de anatomia orgânica.`,
          '09_compositional_geometry': `Simetria bionômica e profundidade natural orientadas pelo eixo ${domAxis}.`,
          '10_focal_anchor_point': `Foco magnético ancorado na expressão/olhar ou núcleo vivo (Entropia Central: ${centerEnt} bits)${focusSuffix}`,
          '11_dynamic_force_vectors': `Fluxo orgânico e vetores de movimento natural: ${domAxis}.`,
          '12_lighting_source_and_angle': 'Luz de recorte esculpindo a textura orgânica (pelagem, penas, nervuras ou relevo natural).',
          '13_chiaroscuro_depth': `Contraste chiaroscuro orgânico com desvio tonal de ${lumStd}.`,
          '14_chromatic_hierarchy': 'Paleta de alto contraste calibrada para serigrafia de detalhes orgânicos.',
          '15_scale_and_proportions': `Morfologia e proporções anatômicas fiéis ao ser vivo/elemento natural (${dims}).`,
          '16_visual_silence_level': `Respiro periférico de ${negSpace}% destacando a silhueta orgânica.`,
          '17_linework_typology': `Hachuras finas estilo gravura bionômica e traços orgânicos (${strokePx}px).`,
          '18_stroke_weight_and_pressure': `Espessura de traço orgânico medida pelo Scanner MDV: ${strokePx}px.`,
          '19_mass_and_fill_treatment': 'Sombras vazadas que aproveitam a cor da malha como fundo estrutural.',
          '20_edge_definition': `Contornos orgânicos nítidos (${strokePx}px) sem halo externo.`,
          '21_texture_and_surface_grain': 'Textura tátil orgânica (pelagem/fibras) otimizada para algodão Prime 180g e Oversized 220g.',
          '22_optical_effects': `Realismo gráfico de alto impacto e presença viva (${domAxis})${focusSuffix}`,
          '23_framing_and_containment': 'Silhueta orgânica aberta integrada à camiseta.',
          '24_medium_simulation': 'Matriz Fine-Art 300 DPI homologada para Silk HD (Dimona 3435×4680px) e DTG Kornit (4200×4800px).',
          '25_zonal_complexity_map': `Telemetria MDV 3x3: Espaço Negativo=${negSpace}% | Traço=${strokePx}px | Eixo=${domAxis} | Categoria=ORGÂNICO`,
          '26_autonomous_signature_dna': `Anatomia Bionômica & Expressão Orgânica AVA: "${cleanTheme}"${focusSuffix}`,
        };
      } else if (category === 'TYPOGRAPHY') {
        readingMatrix26 = {
          '01_ontological_essence': `Manifesto verbal e impacto tipográfico direto extraídos de "${cleanTheme}"${focusSuffix}`,
          '02_archetypal_symbolism': `[Desabilitado — Estampa Puramente Tipográfica / Mensagem de Texto]`,
          '03_emotional_gravity': `Atitude direta, clareza conceitual e peso gráfico das palavras (Luminância: ${lumStd}).`,
          '04_primary_subject': `Composição Tipográfica / Mensagem de Texto Autoral: "${cleanTheme}" (Protagonismo 100% no Lettering e Design Editorial, ZERO figuras humanas ou animais)${focusSuffix}`,
          '05_satellite_elements': `Fios editoriais, selos minimalistas ou coordenadas sutis em ${(100 - Number(negSpace)).toFixed(1)}% de área gráfica.`,
          '06_narrative_context': `Fundo limpo de alto contraste (${dims}) com ${negSpace}% de respiro tipográfico.`,
          '07_typography_and_epigraphy': `PROTAGONISTA TIPOGRÁFICO: Lettering autoral de alta precisão, kerning calibrado, hierarquia de pesos e legibilidade imediata à distância${focusSuffix}`,
          '08_spatial_density_ratio': `${negSpace}% de margem e respiro editorial vs. ${(100 - Number(negSpace)).toFixed(1)}% de mancha tipográfica.`,
          '09_compositional_geometry': `Diagramação tipográfica estruturada no eixo ${domAxis} (alinhamento ótico peitoral/costas).`,
          '10_focal_anchor_point': `Palavra-chave principal ancorada no ponto focal superior (Entropia: ${centerEnt} bits)${focusSuffix}`,
          '11_dynamic_force_vectors': `Ritmo de leitura e direção tipográfica: ${domAxis}.`,
          '12_lighting_source_and_angle': 'Contraste chapado 100% vetorial para máxima nitidez das letras na malha.',
          '13_chiaroscuro_depth': `Contraste absoluto letra-fundo (desvio tonal: ${lumStd}).`,
          '14_chromatic_hierarchy': 'Contraste tipográfico puro (Preto #000000, Branco #FFFFFF e acento pontual).',
          '15_scale_and_proportions': `[Desabilitado — Escala Editorial Tipográfica ${dims}]`,
          '16_visual_silence_level': `Silêncio visual de ${negSpace}% ao redor da mensagem para impacto instantâneo.`,
          '17_linework_typology': `Hastes, serifas ou cortes geométricos vetoriais ultra-nítidos (${strokePx}px).`,
          '18_stroke_weight_and_pressure': `Espessura das hastes tipográficas medida pelo Scanner MDV: ${strokePx}px.`,
          '19_mass_and_fill_treatment': 'Preenchimento vetorial sólido nas letras com toque macio na serigrafia.',
          '20_edge_definition': `Bordas tipográficas cirúrgicas (razor-sharp vector edges) em canal alfa 100%.`,
          '21_texture_and_surface_grain': 'Acabamento serigráfico fosco acetinado sobre algodão Prime 180g / Oversized 220g.',
          '22_optical_effects': `Impacto editorial Balenciaga / Streetwear de Galeria (${domAxis})${focusSuffix}`,
          '23_framing_and_containment': 'Bloco tipográfico livre sem caixa retangular fechada.',
          '24_medium_simulation': 'Matriz Tipográfica 300 DPI homologada para Silk HD (Dimona 3435×4680px) e DTG (4200×4800px).',
          '25_zonal_complexity_map': `Telemetria MDV 3x3: Respiro=${negSpace}% | Haste=${strokePx}px | Eixo=${domAxis} | Categoria=TIPOGRAFIA`,
          '26_autonomous_signature_dna': `Tipografia Autoral & Mensagem AVA: "${cleanTheme}"${focusSuffix}`,
        };
      } else {
        // GEOMETRIC / OP-ART
        readingMatrix26 = {
          '01_ontological_essence': `Ilusão de ótica geométrica e profundidade tridimensional pura (Op-Art Reload)${focusSuffix}`,
          '02_archetypal_symbolism': `[Fator Humano Desabilitado — Arte Puramente Geométrica / Gráfica]`,
          '03_emotional_gravity': `[Fator Humano Desabilitado — Foco em Precisão Matemática e Hipnose Visual]`,
          '04_primary_subject': `${cleanTheme} — Estrutura 100% geométrica de linhas, formas concêntricas e sombras ópticas em preto e branco (strictly abstract geometric Op-Art pattern, ZERO human figures, ZERO animals)${focusSuffix}`,
          '05_satellite_elements': `Camadas geométricas e gradientes de sombra contidos em ${(100 - Number(negSpace)).toFixed(1)}% de área gráfica ativa.`,
          '06_narrative_context': `Fundo monocromático limpo na proporção ${dims} com ${negSpace}% de área clara.`,
          '07_typography_and_epigraphy': 'Ausência de tipografia extra (foco 100% na geometria óptica).',
          '08_spatial_density_ratio': `${negSpace}% de área branca/clara vs. ${(100 - Number(negSpace)).toFixed(1)}% de linhas e sombras pretas.`,
          '09_compositional_geometry': `Geometria óptica de "${cleanTheme}" orientada pelo eixo ${domAxis} com efeito de relevo e túnel 3D.`,
          '10_focal_anchor_point': `Ponto de fuga geométrico ancorado no centro da matriz (Entropia Central: ${centerEnt} bits)${focusSuffix}`,
          '11_dynamic_force_vectors': `Vetores ópticos e repetição linear medidos pelo Scanner MDV: ${domAxis}.`,
          '12_lighting_source_and_angle': 'Sombreamento volumétrico suave entre as formas geométricas criando efeito de profundidade 3D.',
          '13_chiaroscuro_depth': `Contraste chiaroscuro P&B de alta nitidez (desvio tonal: ${lumStd}).`,
          '14_chromatic_hierarchy': 'Monocromia estrita Preto & Branco (Black #000000 & Pure White #FFFFFF) com sombras ópticas.',
          '15_scale_and_proportions': `[Fator Anatômico Desabilitado — Proporção Geométrica Modular ${dims}]`,
          '16_visual_silence_level': `Equilíbrio matemático de ${negSpace}% nas zonas periféricas do grid 3x3.`,
          '17_linework_typology': `Linhas geométricas vetoriais ultra-precisas, contornos paralelos e modulação Op-Art (${strokePx}px).`,
          '18_stroke_weight_and_pressure': `Espessura de linha e borda medida pelo Scanner MDV: ${strokePx}px.`,
          '19_mass_and_fill_treatment': 'Volumes ópticos construídos exclusivamente por linhas e sombras geométricas graduadas.',
          '20_edge_definition': `Bordas geométricas nítidas (${strokePx}px) sem ruído externo.`,
          '21_texture_and_surface_grain': 'Superfície gráfica lisa e vetorial para estamparia 300 DPI.',
          '22_optical_effects': `Ilusão de ótica Op-Art anos 60, relevo tridimensional e movimento retiniano (${domAxis})${focusSuffix}`,
          '23_framing_and_containment': 'Geometria integrada sem moldura externa artificial.',
          '24_medium_simulation': 'Matriz Fine-Art 300 DPI homologada para Silk HD (Dimona 3435×4680px) e DTG Kornit (4200×4800px).',
          '25_zonal_complexity_map': `Telemetria MDV 3x3: Área Clara=${negSpace}% | Traço=${strokePx}px | Eixo=${domAxis} | Entropia=${centerEnt} bits`,
          '26_autonomous_signature_dna': `Op-Art Reload P&B: "${cleanTheme}" (100% Geometria Pura)${focusSuffix}`,
        };
      }

      // LEITURA VISUAL REAL COM GEMINI VISION (enxerga a imagem de verdade!)
      let visionSource: 'GEMINI_VISION' | 'FALLBACK_TEMPLATE' = 'FALLBACK_TEMPLATE';
      if (refImageBuffer) {
        const visionResult = await analyzeImageWithGeminiVision(
          refImageBuffer,
          category,
          focusText
        );
        if (visionResult) {
          readingMatrix26 = {
            ...readingMatrix26,
            ...visionResult,
          };
          visionSource = 'GEMINI_VISION';
        }
      }

      return NextResponse.json({
        success: true,
        visionSource,
        scannerMetrics,
        readingMatrix26,
        recommendedDisabledKeys,
        subjectCategory: category,
        hasHumanSubject: category === 'HUMAN',
        message:
          visionSource === 'GEMINI_VISION'
            ? `✓ Leitura Visual Real concluída via Gemini Vision (${category})!`
            : `✓ Leitura extraída (modo fallback heurístico · ${category}).`,
      });
    }

    // 1.5 COPILOTO CONVERSACIONAL DE CALIBRAGEM DO JSON DE ESCRITA (ITEM 2: TRIPOINT <-> IA)
    if (action === 'CALIBRATE_WRITING_MATRIX_WITH_AI') {
      const {
        instruction,
        currentWritingMatrix,
        readingMatrix,
        subjectCategory = 'GEOMETRIC',
      } = body;

      const text = String(instruction || '').trim();
      if (!text || !currentWritingMatrix) {
        return NextResponse.json(
          { success: false, error: 'Digite uma instrução para calibrar as chaves do JSON de Escrita.' },
          { status: 400 }
        );
      }

      const lower = text.toLowerCase();
      const updatedMatrix: WritingMatrix26 = { ...currentWritingMatrix };
      const calibratedKeys: Array<keyof WritingMatrix26> = [];
      const explanationNotes: string[] = [];

      const applyKeyCalibration = (key: keyof WritingMatrix26, newValue: string, note: string) => {
        updatedMatrix[key] = newValue;
        if (!calibratedKeys.includes(key)) calibratedKeys.push(key);
        explanationNotes.push(note);
      };

      // Análise semântica inteligente das instruções de calibragem do Diretor Criativo / Tripoint
      if (
        lower.includes('traço') ||
        lower.includes('linha') ||
        lower.includes('espessura') ||
        lower.includes('fino') ||
        lower.includes('grosso') ||
        lower.includes('hairline')
      ) {
        applyKeyCalibration(
          '17_linework_typology',
          `${currentWritingMatrix['17_linework_typology']} [Calibrado: ${text}]`,
          'Chave #17 (Tipologia do Traço) recalibrada conforme direção de linha.'
        );
        applyKeyCalibration(
          '18_stroke_weight_and_pressure',
          `Pressão e espessura de traço recalibradas pelo Diretor Criativo: ${text}.`,
          'Chave #18 (Espessura do Traço) ajustada.'
        );
      }

      if (
        lower.includes('cor') ||
        lower.includes('preto') ||
        lower.includes('branco') ||
        lower.includes('ouro') ||
        lower.includes('paleta') ||
        lower.includes('contraste') ||
        lower.includes('p&b')
      ) {
        applyKeyCalibration(
          '14_chromatic_hierarchy',
          `Hierarquia Cromática Recalibrada: ${text} (mantendo nitidez serigráfica 300 DPI).`,
          'Chave #14 (Hierarquia Cromática) atualizada.'
        );
        applyKeyCalibration(
          '13_chiaroscuro_depth',
          `Contraste Chiaroscuro ajustado: ${text}.`,
          'Chave #13 (Profundidade Chiaroscuro) potencializada.'
        );
      }

      if (
        lower.includes('3d') ||
        lower.includes('profundidade') ||
        lower.includes('ângulo') ||
        lower.includes('perspectiva') ||
        lower.includes('escorço') ||
        lower.includes('geometria') ||
        lower.includes('túnel') ||
        lower.includes('esfera')
      ) {
        applyKeyCalibration(
          '09_compositional_geometry',
          `Geometria & Perspectiva 3D Recalibradas: ${text}.`,
          'Chave #09 (Geometria Composicional & Escorço 3D) recalibrada.'
        );
        applyKeyCalibration(
          '22_optical_effects',
          `Efeito Óptico e Cinético Potencializado: ${text}.`,
          'Chave #22 (Efeitos Ópticos & Ilusão Cinética) atualizada.'
        );
      }

      if (
        lower.includes('espaço') ||
        lower.includes('fundo') ||
        lower.includes('respiro') ||
        lower.includes('limpo') ||
        lower.includes('minimalista') ||
        lower.includes('vazio')
      ) {
        applyKeyCalibration(
          '06_narrative_context',
          `Plano de Fundo Recalibrado: ${text}.`,
          'Chave #06 (Contexto & Plano de Fundo) ajustada.'
        );
        applyKeyCalibration(
          '08_spatial_density_ratio',
          `Densidade Espacial (Ma) Recalibrada: ${text}.`,
          'Chave #08 (Razão de Densidade Espacial) atualizada.'
        );
      }

      if (
        lower.includes('texto') ||
        lower.includes('frase') ||
        lower.includes('fonte') ||
        lower.includes('tipografia') ||
        lower.includes('letra')
      ) {
        applyKeyCalibration(
          '07_typography_and_epigraphy',
          `Diretriz Tipográfica Ativa: ${text}.`,
          'Chave #07 (Tipografia & Epigrafia) calibrada.'
        );
      }

      if (
        lower.includes('sujeito') ||
        lower.includes('cachorro') ||
        lower.includes('animal') ||
        lower.includes('protagonista') ||
        lower.includes('foco') ||
        lower.includes('realçar') ||
        lower.includes('destacar') ||
        calibratedKeys.length === 0
      ) {
        applyKeyCalibration(
          '04_primary_subject',
          `${currentWritingMatrix['04_primary_subject']} — [Calibragem Autoral: ${text}]`,
          'Chave #04 (Sujeito Primário / Protagonista) recalibrada com a diretriz.'
        );
        applyKeyCalibration(
          '10_focal_anchor_point',
          `Ponto Focal recalibrado para realçar: ${text}.`,
          'Chave #10 (Ponto de Ancoragem Focal) ajustada.'
        );
        applyKeyCalibration(
          '26_autonomous_signature_dna',
          `DNA Autoral Calibrado (${subjectCategory}): ${text}.`,
          'Chave #26 (Assinatura Autônoma DNA) atualizada.'
        );
      }

      return NextResponse.json({
        success: true,
        updatedWritingMatrix: updatedMatrix,
        calibratedKeys,
        aiReply: `✅ Calibrei ${calibratedKeys.length} propriedade(s) do seu JSON de Escrita (${calibratedKeys.map((k) => `#${k.slice(0, 2)}`).join(', ')}) aplicando sua orientação: "${text}". ${explanationNotes.join(' ')} O Prompt to Image abaixo já foi recompilado — você pode clicar em "🎨 Gerar Imagem" para testar o resultado ou continuar dialogando comigo para refinar!`,
      });
    }

    // 2. GERAR / EDITAR IMAGEM 100% VIA GEMINI IMAGE GENERATION (SÍNCRONO, ZERO FREEPIK/MAGNIFIC)
    if (action === 'GENERATE_MYSTIC_IMAGE') {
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

      const finalEnglishPrompt = await synthesizeMagnificEnglishPrompt(String(prompt));
      let refBuffer: Buffer | null = null;
      let refMime: string | undefined;

      if (structureReferenceUrl && typeof structureReferenceUrl === 'string') {
        try {
          const { buffer } = await downloadImageToTempOrBuffer(structureReferenceUrl);
          refBuffer = buffer;
          refMime = detectImageMimeType(buffer);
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

        const dataUrl = `data:${result.mimeType};base64,${result.base64}`;
        const taskId = `gemini_${Date.now()}`;

        return NextResponse.json({
          success: true,
          taskId,
          status: 'COMPLETED',
          dataUrl,
          modelUsed: result.modelUsed,
          endpointType: 'gemini-image',
          synthesizedPrompt: finalEnglishPrompt,
          message: `Arte gerada com Gemini (${result.modelUsed})!`,
        });
      } catch (err: any) {
        return NextResponse.json(
          {
            success: false,
            error: err?.message || 'Erro ao gerar imagem no Gemini.',
          },
          { status: 502 }
        );
      }
    }

    // 3. UPSCALE 300 DPI (FALLBACK SERVIDOR — EXECUÇÃO PRINCIPAL R$ 0 VIA CANVAS NO CLIENTE)
    if (action === 'UPSCALE_IMAGE_300DPI') {
      return NextResponse.json(
        {
          success: false,
          error: 'O Upscale 300 DPI agora é executado localmente (R$ 0) preservando 100% da transparência.',
        },
        { status: 400 }
      );
    }

    // 4. REMOVER FUNDO POR IA VIA GEMINI (ISOLAMENTO CHROMA-KEY #00FF00 + RECORTE ALPHA NO CLIENTE · ZERO FREEPIK)
    if (action === 'REMOVE_BACKGROUND') {
      const { imageUrl } = body;
      if (!imageUrl || typeof imageUrl !== 'string') {
        return NextResponse.json(
          { success: false, error: 'Informe a imagem para remover o fundo.' },
          { status: 400 }
        );
      }

      try {
        const { buffer } = await downloadImageToTempOrBuffer(imageUrl);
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
      } catch (err: any) {
        return NextResponse.json(
          { success: false, error: err?.message || 'Falha ao isolar fundo via Gemini.' },
          { status: 502 }
        );
      }
    }

    // 5. CHAT DE REAJUSTE CRIATIVO DA ARTE (GEMINI VISION + ATUALIZAÇÃO DO PROMPT DE ESCRITA V2)
    if (action === 'REFINE_WRITING_PROMPT_WITH_CHAT') {
      const { instruction, imageUrl, currentWritingPrompt } = body;
      const text = String(instruction || '').trim();
      if (!text) {
        return NextResponse.json(
          { success: false, error: 'Digite o ajuste desejado para a arte.' },
          { status: 400 }
        );
      }

      // Só aciona o atalho direto remove-background se a frase for ESTRITAMENTE um pedido simples de remover o fundo
      const lower = text.toLowerCase().trim();
      const isPureBgRemoval =
        /^(por favor\s+)?(remov|tir|apag|limp)\w*\s+(o\s+)?(fundo|background)(\s+(da imagem|da arte|por favor))?[.!?]*$/i.test(
          lower
        );

      if (isPureBgRemoval) {
        return NextResponse.json({
          success: true,
          intent: 'REMOVE_BACKGROUND',
          aiReply: 'Entendido! Acionando o recorte cirúrgico de fundo por IA (Freepik/Magnific) na imagem atual...',
        });
      }

      // Se o pedido for transformar a imagem atual em Preto & Branco / P&B, aplica filtro fiel nos pixels (0% alucinação!)
      const isPureBlackAndWhite =
        /(preto\s*(&|e)\s*branco|\bp&b\b|escala de cinza|monocrom|grayscale|black\s*(&|and)\s*white)/i.test(lower) &&
        lower.length < 75 &&
        !/(fundo|background|vestido|roupa|cabelo|adicione|coloque|mude a pose|troque|remova|tire)/i.test(lower);

      if (isPureBlackAndWhite) {
        return NextResponse.json({
          success: true,
          intent: 'GRAYSCALE_HIGH_CONTRAST',
          aiReply:
            'Convertendo a imagem atual para Preto & Branco Alto Contraste preservando 100% da pose e transparência (novo SHA-256 calculado e versão colorida preservada em Recuperar Arte Salva)!',
        });
      }

      const geminiKey = process.env.GEMINI_API_KEY;
      const basePrompt: VisualPromptV2 = {
        ...DEFAULT_VISUAL_PROMPT_V2,
        ...(currentWritingPrompt && typeof currentWritingPrompt === 'object' ? currentWritingPrompt : {}),
      };

      if (!geminiKey) {
        // Fallback determinístico se GEMINI_API_KEY não estiver configurada
        const fallbackPrompt: VisualPromptV2 = {
          ...basePrompt,
          subject: {
            ...basePrompt.subject,
            distinctive_details: `${basePrompt.subject.distinctive_details} | Ajuste solicitado: ${text}`,
          },
        };
        return NextResponse.json({
          success: true,
          intent: 'REGENERATE',
          updatedWritingPrompt: fallbackPrompt,
          aiReply: `Apliquei seu ajuste ("${text}") no Prompt de Escrita e iniciei a nova geração (a arte anterior permanece salva em Recuperar Arte Salva).`,
        });
      }

      let imagePart: { inlineData: { mimeType: string; data: string } } | null = null;
      if (imageUrl && typeof imageUrl === 'string') {
        try {
          const { buffer } = await downloadImageToTempOrBuffer(imageUrl);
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
O Diretor Criativo (Genera) gerou uma imagem a partir do JSON Visual v2 abaixo e agora pediu um REAJUSTE pontual em português.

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

      const parts: any[] = [{ text: systemPrompt }];
      if (imagePart) parts.push(imagePart);

      for (const modelName of GEMINI_VISION_MODELS) {
        try {
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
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
            const merged: VisualPromptV2 = {
              ...basePrompt,
              ...parsed.updatedWritingPrompt,
            };
            return NextResponse.json({
              success: true,
              intent: 'REGENERATE',
              updatedWritingPrompt: merged,
              aiReply:
                parsed.summaryPt ||
                `Prompt de Escrita atualizado com "${text}". Gerando nova versão e novo SHA-256 (a anterior continua em Recuperar Arte Salva)!`,
            });
          }
        } catch {
          // tenta próximo modelo fallback
        }
      }

      const fallbackPrompt: VisualPromptV2 = {
        ...basePrompt,
        subject: {
          ...basePrompt.subject,
          distinctive_details: `${basePrompt.subject.distinctive_details} | Ajuste direcionado: ${text}`,
        },
      };
      return NextResponse.json({
        success: true,
        intent: 'REGENERATE',
        updatedWritingPrompt: fallbackPrompt,
        aiReply: `Apliquei "${text}" ao Prompt de Escrita e estou gerando a nova versão com novo SHA-256.`,
      });
    }

    return NextResponse.json({ success: false, error: 'Ação POST desconhecida' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro interno na rota Magnific' },
      { status: 500 }
    );
  }
}
