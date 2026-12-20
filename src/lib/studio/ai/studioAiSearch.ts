/**
 * Busca Pública Gratuita de Imagens de Referência para o Studio AVA.
 * Fontes: Openverse API (Creative Commons) + Wikimedia Commons + Acervo Curado Local.
 * Zero dependência de API keys pagas (R$ 0).
 */

export interface StudioReferenceResource {
  id: string;
  title: string;
  previewUrl: string;
  type: string;
  orientation: string;
  author: string;
  license: string;
}

export interface ReferenceSearchResult {
  resources: StudioReferenceResource[];
  total: number;
  lastPage: number;
  source: string;
  apiNotice?: string;
}

export const CURATED_FALLBACK_REFERENCES: StudioReferenceResource[] = [
  {
    id: 'AVA-REF-001',
    title: 'Bailarina de Jazz em Salto 3D — 75° Escorço Eixo Z (Arte Inaugural)',
    previewUrl: '/imagens/projetos/Testes/AVA-TEST-001_jazz_dancer_3d_75deg.jpg',
    type: 'vector',
    orientation: 'vertical',
    author: 'AVA Atelier',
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
    title: 'Geometria Cinética Minimalista — Off-White 180g',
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

async function fetchOpenversePage(
  term: string,
  page: number
): Promise<{ resources: StudioReferenceResource[]; total: number; lastPage: number }> {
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
  const resources: StudioReferenceResource[] = rawItems
    .filter((it: Record<string, unknown>) => it?.thumbnail || it?.url)
    .map((it: Record<string, unknown>, idx: number) => ({
      id: String(it.id || `OV-${page}-${idx + 1}`),
      title: String(it.title || `Referência #${idx + 1} (${term})`).slice(0, 110),
      previewUrl: String(it.thumbnail || it.url),
      type: String(it.category || 'photo'),
      orientation: Number(it.height || 0) >= Number(it.width || 0) ? 'vertical' : 'horizontal',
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
): Promise<{ resources: StudioReferenceResource[]; total: number; lastPage: number }> {
  const chunks = Math.min(3, Math.max(1, Math.ceil(limit / 20)));
  const startSubPage = (page - 1) * chunks + 1;

  const runBatch = async (queryTerm: string) => {
    const pagesToFetch = Array.from({ length: chunks }, (_, i) => startSubPage + i);
    const settled = await Promise.allSettled(
      pagesToFetch.map((subPage) => fetchOpenversePage(queryTerm, subPage))
    );
    const seen = new Set<string>();
    const combined: StudioReferenceResource[] = [];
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

  // Relaxa para as 2 primeiras palavras se o termo composto trouxer poucos resultados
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
): Promise<{ resources: StudioReferenceResource[]; total: number; lastPage: number }> {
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
  const pagesList = Object.values(pagesObj) as Array<Record<string, unknown>>;

  const resources: StudioReferenceResource[] = [];
  for (const p of pagesList) {
    const infoList = p?.imageinfo;
    const info = Array.isArray(infoList) ? (infoList[0] as Record<string, unknown>) : null;
    const preview = info?.thumburl || info?.url;
    if (!preview || /\.(svg|pdf|tif|tiff|djvu|ogv|webm)$/i.test(String(info?.url || ''))) continue;

    const cleanTitle = String(p?.title || '')
      .replace(/^File:/i, '')
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
    const extmeta = (info?.extmetadata || {}) as Record<string, { value?: string }>;
    const artistRaw = String(extmeta?.Artist?.value || 'Wikimedia Commons')
      .replace(/<[^>]+>/g, '')
      .trim();

    resources.push({
      id: `WM-${String(p.pageid || resources.length + 1)}`,
      title: cleanTitle || `Referência Wikimedia (${term})`,
      previewUrl: String(preview),
      type: 'photo',
      orientation: Number(info?.height || 0) >= Number(info?.width || 0) ? 'vertical' : 'horizontal',
      author: artistRaw.slice(0, 60) || 'Wikimedia Commons',
      license: String(extmeta?.LicenseShortName?.value || 'Wikimedia Free'),
    });
  }

  return {
    resources,
    total: resources.length + offset,
    lastPage: resources.length >= safeLimit ? page + 1 : page,
  };
}

export async function searchPublicReferences(
  term: string,
  page: number,
  limit: number
): Promise<ReferenceSearchResult> {
  try {
    let result: { resources: StudioReferenceResource[]; total: number; lastPage: number } | null = null;
    let source = 'OPENVERSE_PUBLIC_API';

    try {
      const ov = await searchOpenverseReferences(term, page, limit);
      if (ov.resources.length > 0) result = ov;
    } catch (ovErr) {
      console.warn('Openverse search fallback -> Wikimedia Commons:', ovErr);
    }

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
            source = 'OPENVERSE_WIKIMEDIA_PUBLIC';
          } else {
            result = wm;
            source = 'WIKIMEDIA_PUBLIC_API';
          }
        }
      } catch (wmErr) {
        console.warn('Wikimedia search falhou:', wmErr);
      }
    }

    if (result && result.resources.length > 0) {
      return { ...result, source };
    }

    return {
      resources: CURATED_FALLBACK_REFERENCES,
      total: CURATED_FALLBACK_REFERENCES.length,
      lastPage: 1,
      source: 'FALLBACK_CURATED',
      apiNotice: 'Nenhum resultado público encontrado para este termo. Exibindo acervo curado local.',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro de rede';
    return {
      resources: CURATED_FALLBACK_REFERENCES,
      total: CURATED_FALLBACK_REFERENCES.length,
      lastPage: 1,
      source: 'FALLBACK_CURATED',
      apiNotice: `Busca pública indisponível (${message}). Exibindo acervo curado local.`,
    };
  }
}
