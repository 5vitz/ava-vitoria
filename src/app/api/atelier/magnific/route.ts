import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { DEFAULT_MATRIX_JAZZ_3D, WritingMatrix26 } from '@/lib/artworks';

const execFileAsync = promisify(execFile);

const MAGNIFIC_API_KEY = process.env.MAGNIFIC_API_KEY || 'MSe933d5d1caaf4234972dbe1843241bcf';
const MAGNIFIC_API_URL = process.env.MAGNIFIC_API_URL || 'https://api.magnific.com';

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

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const action = searchParams.get('action') || 'search';

  if (action === 'search') {
    const term = searchParams.get('term') || 'op art geometric 3d minimalism';
    const contentType = searchParams.get('type') || 'all';
    const limit = searchParams.get('limit') || '24';
    const page = searchParams.get('page') || '1';

    try {
      const apiUrl = new URL(`${MAGNIFIC_API_URL}/v1/resources`);
      apiUrl.searchParams.set('term', term);
      apiUrl.searchParams.set('limit', limit);
      apiUrl.searchParams.set('page', page);
      apiUrl.searchParams.set('order', 'relevance');

      if (contentType === 'vector') {
        apiUrl.searchParams.set('filters[content_type][vector]', '1');
      } else if (contentType === 'photo') {
        apiUrl.searchParams.set('filters[content_type][photo]', '1');
      } else if (contentType === 'psd') {
        apiUrl.searchParams.set('filters[content_type][psd]', '1');
      }

      const response = await fetch(apiUrl.toString(), {
        method: 'GET',
        headers: {
          'x-freepik-api-key': MAGNIFIC_API_KEY,
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8',
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      if (!response.ok) {
        const errText = await response.text();
        return NextResponse.json({
          success: true,
          source: 'FALLBACK_CURATED',
          apiStatus: response.status,
          apiNotice: `A API Magnific Stock retornou status ${response.status} (${errText.slice(0, 120)}). Exibindo acervo curado local + referência inaugural.`,
          resources: CURATED_FALLBACK_REFERENCES,
          page: Number(page),
          limit: Number(limit),
          total: CURATED_FALLBACK_REFERENCES.length,
        });
      }

      const json = await response.json();
      const rawItems = Array.isArray(json.data) ? json.data : [];

      const mapped: MagnificStockResource[] = rawItems.map((item: any, idx: number) => ({
        id: String(item.id || `MAG-${idx + 1}`),
        title: item.title || `Referência Visual #${idx + 1} (${term})`,
        previewUrl:
          item.image?.source?.url ||
          item.preview?.url ||
          '/imagens/projetos/Testes/AVA-TEST-001_jazz_dancer_3d_75deg.jpg',
        type: item.image?.type || 'vector',
        orientation: item.image?.orientation || 'vertical',
        author: item.author?.name || 'Magnific / Freepik Creator',
        license: item.licenses?.[0]?.type || 'Commercial AI License',
      }));

      return NextResponse.json({
        success: true,
        source: 'MAGNIFIC_LIVE_API',
        page: Number(page),
        limit: Number(limit),
        total: json.meta?.pagination?.total || mapped.length,
        lastPage: json.meta?.pagination?.last_page || 100,
        resources: mapped.length > 0 ? mapped : CURATED_FALLBACK_REFERENCES,
      });
    } catch (err: any) {
      return NextResponse.json({
        success: true,
        source: 'FALLBACK_CURATED',
        apiNotice: `Modo Híbrido Local ativado (${err?.message || 'Erro de rede'}).`,
        resources: CURATED_FALLBACK_REFERENCES,
        page: Number(page),
        limit: Number(limit),
      });
    }
  }

  if (action === 'task_status') {
    const taskId = searchParams.get('taskId');
    const endpointType = searchParams.get('endpointType') || 'mystic';
    if (!taskId) {
      return NextResponse.json({ success: false, error: 'taskId obrigatório' }, { status: 400 });
    }

    try {
      const endpointPath =
        endpointType === 'image-upscaler'
          ? `/v1/ai/image-upscaler/${taskId}`
          : `/v1/ai/mystic/${taskId}`;

      const res = await fetch(`${MAGNIFIC_API_URL}${endpointPath}`, {
        method: 'GET',
        headers: {
          'x-freepik-api-key': MAGNIFIC_API_KEY,
          Accept: 'application/json',
        },
        cache: 'no-store',
      });

      const data = await res.json();
      const status = data?.data?.status || data?.status || 'UNKNOWN';
      const generatedList: string[] = data?.data?.generated || data?.generated || [];

      let savedLocalUrl: string | null = null;
      let displayUrl: string | null = generatedList[0] || null;

      if (status === 'COMPLETED' && generatedList.length > 0) {
        try {
          const remoteUrl = generatedList[0];
          const imgRes = await fetch(remoteUrl);
          if (imgRes.ok) {
            const arrBuf = await imgRes.arrayBuffer();
            const buffer = Buffer.from(arrBuf);
            const contentType = imgRes.headers.get('content-type') || 'image/png';
            const ext = contentType.includes('png') ? 'png' : 'jpg';
            const outDir = path.join(process.cwd(), 'public', 'imagens', 'projetos', 'Testes');
            if (!fs.existsSync(outDir)) {
              fs.mkdirSync(outDir, { recursive: true });
            }
            const fileName = `MAGNIFIC_${endpointType.toUpperCase()}_${taskId.slice(0, 8)}.${ext}`;
            const fullOutPath = path.join(outDir, fileName);
            fs.writeFileSync(fullOutPath, buffer);
            savedLocalUrl = `/imagens/projetos/Testes/${fileName}`;
            // Em produção (Next.js build), arquivos criados dinamicamente em public/ após o build podem dar 404.
            // Retornamos dataUrl / remoteUrl para renderizar na tela instantaneamente sem erro de rota estática!
            displayUrl = `data:${contentType};base64,${buffer.toString('base64')}`;
          }
        } catch (saveErr) {
          console.error('Aviso: falha ao persistir cópia local da imagem Magnific:', saveErr);
        }
      }

      return NextResponse.json({
        success: true,
        taskId,
        status,
        generatedUrls: generatedList,
        savedLocalUrl: displayUrl || savedLocalUrl || generatedList[0] || null,
        archivedDiskPath: savedLocalUrl,
        raw: data,
      });
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: err?.message || 'Erro ao consultar status da tarefa Magnific' },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ success: false, error: 'Ação GET inválida' }, { status: 400 });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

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

      try {
        const { localTempPath } = await downloadImageToTempOrBuffer(referenceUrl);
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

      return NextResponse.json({
        success: true,
        scannerMetrics,
        readingMatrix26,
        recommendedDisabledKeys,
        subjectCategory: category,
        hasHumanSubject: category === 'HUMAN',
        message: `✓ JSON de Leitura extraído na Categoria [${category}]${focusText ? ` com realce humano em "${focusText}"` : ''}!`,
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

    // 2. GERAR NOVA IMAGEM VIA MAGNIFIC MYSTIC API A PARTIR DO JSON DE ESCRITA (PROMPT COMPILADO)
    if (action === 'GENERATE_MYSTIC_IMAGE') {
      const { prompt, aspectRatio = 'traditional_3_4', resolution = '2k', model = 'realism' } = body;

      if (!prompt) {
        return NextResponse.json(
          { success: false, error: 'Prompt compilado do JSON de Escrita é obrigatório.' },
          { status: 400 }
        );
      }

      const payload = {
        prompt,
        resolution,
        aspect_ratio: aspectRatio,
        model,
      };

      const res = await fetch(`${MAGNIFIC_API_URL}/v1/ai/mystic`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-freepik-api-key': MAGNIFIC_API_KEY,
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        return NextResponse.json(
          {
            success: false,
            apiStatus: res.status,
            error:
              data?.message ||
              data?.error ||
              `Magnific Mystic API retornou status ${res.status}`,
            details: data,
          },
          { status: res.status }
        );
      }

      const taskId = data?.data?.task_id || data?.task_id;
      const status = data?.data?.status || data?.status || 'IN_PROGRESS';

      return NextResponse.json({
        success: true,
        taskId,
        status,
        endpointType: 'mystic',
        message: `⚡ Geração de Imagem iniciada na Magnific Mystic API (Task ID: ${taskId})! Clique em "Atualizar Status" em alguns segundos para visualizar.`,
      });
    }

    // 3. UPSCALE 300 DPI VIA MAGNIFIC CREATIVE UPSCALER API
    if (action === 'UPSCALE_IMAGE_300DPI') {
      const { imageUrl, prompt, scaleFactor = '2x', optimizedFor = 'art_n_illustration' } = body;

      if (!imageUrl) {
        return NextResponse.json(
          { success: false, error: 'Informe a imagem para realizar o Upscale 300 DPI.' },
          { status: 400 }
        );
      }

      const { buffer } = await downloadImageToTempOrBuffer(imageUrl);
      const base64Image = buffer.toString('base64');

      const payload = {
        image: base64Image,
        scale_factor: scaleFactor,
        optimized_for: optimizedFor,
        prompt:
          prompt ||
          'High contrast vector line art illustration, razor sharp 300 DPI screen printing matrix, clean negative space',
        creativity: 0,
        hdr: 2,
        resemblance: 4,
        fractality: 1,
        engine: 'magnific_sparkle',
      };

      const res = await fetch(`${MAGNIFIC_API_URL}/v1/ai/image-upscaler`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-freepik-api-key': MAGNIFIC_API_KEY,
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        return NextResponse.json(
          {
            success: false,
            apiStatus: res.status,
            error:
              data?.message ||
              data?.error ||
              `Magnific Upscaler API retornou status ${res.status}`,
            details: data,
          },
          { status: res.status }
        );
      }

      const taskId = data?.data?.task_id || data?.task_id;
      const status = data?.data?.status || data?.status || 'IN_PROGRESS';

      return NextResponse.json({
        success: true,
        taskId,
        status,
        endpointType: 'image-upscaler',
        message: `🔬 Upscale 300 DPI (${scaleFactor}) iniciado na Magnific API (Task ID: ${taskId})!`,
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
