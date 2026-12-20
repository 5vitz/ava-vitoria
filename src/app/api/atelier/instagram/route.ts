import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const IG_POSTS_KEY = 'ava_instagram_posts_v1';

export type IgPublishMode = 'SIMULATION' | 'LIVE_META_API';
export type IgPostStatus = 'AGENDADO' | 'PUBLICADO_SIMULACAO' | 'PUBLICADO_REAL' | 'ERRO';

export interface InstagramPostRecord {
  id: string;
  imageUrl: string;
  caption: string;
  productLabel: string;
  mode: IgPublishMode;
  status: IgPostStatus;
  scheduledFor: string; // ISO string
  publishedAt?: string | null;
  metaMediaId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

async function readPosts(): Promise<InstagramPostRecord[]> {
  try {
    const row = await prisma.siteSettings.findUnique({ where: { config_key: IG_POSTS_KEY } });
    if (row?.config_value && Array.isArray(row.config_value)) {
      return row.config_value as unknown as InstagramPostRecord[];
    }
    return [];
  } catch {
    return [];
  }
}

async function savePosts(posts: InstagramPostRecord[]): Promise<void> {
  await prisma.siteSettings.upsert({
    where: { config_key: IG_POSTS_KEY },
    update: { config_value: posts as any },
    create: { config_key: IG_POSTS_KEY, config_value: posts as any },
  });
}

function getMetaConfig() {
  const igAccountId = (process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || '').trim();
  const accessToken = (process.env.INSTAGRAM_ACCESS_TOKEN || '').trim();
  const publicBaseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://avasemlimites.com.br').replace(
    /\/+$/,
    ''
  );
  return {
    igAccountId,
    accessToken,
    publicBaseUrl,
    configured: Boolean(igAccountId && accessToken),
  };
}

function toAbsoluteImageUrl(url: string, baseUrl: string): string {
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return `${baseUrl}${url}`;
  return `${baseUrl}/${url}`;
}

async function publishToMetaGraphApi(post: InstagramPostRecord): Promise<{ mediaId: string }> {
  const { igAccountId, accessToken, publicBaseUrl, configured } = getMetaConfig();
  if (!configured) {
    throw new Error(
      'INSTAGRAM_BUSINESS_ACCOUNT_ID e INSTAGRAM_ACCESS_TOKEN não configurados no .env.'
    );
  }

  const absoluteImageUrl = toAbsoluteImageUrl(post.imageUrl, publicBaseUrl);

  // Passo 1: Criar Container de Mídia na Meta Graph API v21.0
  const createRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(igAccountId)}/media`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: absoluteImageUrl,
        caption: post.caption,
        access_token: accessToken,
      }),
    }
  );
  const createData = await createRes.json();
  if (!createRes.ok || !createData?.id) {
    throw new Error(
      createData?.error?.message || `Falha ao criar mídia no Instagram (HTTP ${createRes.status}).`
    );
  }

  // Passo 2: Publicar o Container criado
  const pubRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(igAccountId)}/media_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: createData.id,
        access_token: accessToken,
      }),
    }
  );
  const pubData = await pubRes.json();
  if (!pubRes.ok || !pubData?.id) {
    throw new Error(
      pubData?.error?.message || `Falha ao publicar mídia no Instagram (HTTP ${pubRes.status}).`
    );
  }

  return { mediaId: String(pubData.id) };
}

async function executeSinglePost(post: InstagramPostRecord): Promise<InstagramPostRecord> {
  const nowIso = new Date().toISOString();
  if (post.mode === 'SIMULATION') {
    return {
      ...post,
      status: 'PUBLICADO_SIMULACAO',
      publishedAt: nowIso,
      errorMessage: null,
    };
  }

  try {
    const { mediaId } = await publishToMetaGraphApi(post);
    return {
      ...post,
      status: 'PUBLICADO_REAL',
      publishedAt: nowIso,
      metaMediaId: mediaId,
      errorMessage: null,
    };
  } catch (err: any) {
    return {
      ...post,
      status: 'ERRO',
      errorMessage: err?.message || 'Erro ao publicar via Meta Graph API.',
    };
  }
}

async function processDuePosts(): Promise<{
  posts: InstagramPostRecord[];
  publishedCount: number;
}> {
  const posts = await readPosts();
  const nowMs = Date.now();
  let publishedCount = 0;
  let changed = false;

  const next: InstagramPostRecord[] = [];
  for (const post of posts) {
    if (post.status === 'AGENDADO' && new Date(post.scheduledFor).getTime() <= nowMs) {
      const done = await executeSinglePost(post);
      if (done.status === 'PUBLICADO_REAL' || done.status === 'PUBLICADO_SIMULACAO') {
        publishedCount += 1;
      }
      changed = true;
      next.push(done);
    } else {
      next.push(post);
    }
  }

  if (changed) {
    await savePosts(next);
  }

  return { posts: next, publishedCount };
}

async function generateCaptionWithGemini(productLabel: string, extraContext: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return `${productLabel} — Nova Coleção AVA Sem Limites.\n\nEstética minimalista, malha premium e estampa autoral em alta definição.\nGaranta a sua no link da bio.\n\n#AVASemLimites #ModaAutoral #StreetwearBrasil #NovaColecao`;
  }

  const prompt = `Crie uma legenda elegante, minimalista e persuasiva em português do Brasil para um post no Instagram da grife de streetwear autoral "AVA Sem Limites" (@avasemlimites).
Peça / Arte: ${productLabel}
Contexto adicional: ${extraContext || 'Lançamento da coleção, foco em desejo, qualidade da malha e link na bio.'}
Regras:
- Máximo de 3 parágrafos curtos e sofisticados (sem excesso de emojis).
- Inclua chamada limpa para o link da bio (avasemlimites.com.br).
- Finalize com 5 hashtags estratégicas em português.
Responda APENAS com o texto da legenda pronto para colar.`;

  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview']) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.65 },
          }),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch {
      // try next model
    }
  }

  return `${productLabel} — AVA Sem Limites.\n\nDisponível em avasemlimites.com.br (link na bio).\n\n#AVASemLimites #ModaAutoral #StreetwearBrasil`;
}

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const { posts, publishedCount } = await processDuePosts();
    const { configured } = getMetaConfig();
    return NextResponse.json({
      success: true,
      posts,
      publishedCount,
      metaConfigured: configured,
      igHandle: '@avasemlimites',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar fila do Instagram.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await req.json();
    const action = String(body?.action || '');

    if (action === 'GENERATE_CAPTION') {
      const productLabel = String(body?.productLabel || 'Peça Autoral AVA').trim();
      const extraContext = String(body?.extraContext || '').trim();
      const caption = await generateCaptionWithGemini(productLabel, extraContext);
      return NextResponse.json({ success: true, caption });
    }

    if (action === 'SCHEDULE_POST') {
      const imageUrl = String(body?.imageUrl || '').trim();
      const caption = String(body?.caption || '').trim();
      const productLabel = String(body?.productLabel || 'Post AVA').trim();
      const mode: IgPublishMode =
        body?.mode === 'LIVE_META_API' ? 'LIVE_META_API' : 'SIMULATION';
      const delayMinutes = Number(body?.delayMinutes || 0);
      const scheduledForInput = String(body?.scheduledFor || '').trim();

      if (!imageUrl) {
        return NextResponse.json(
          { success: false, error: 'Selecione uma imagem antes de agendar ou publicar.' },
          { status: 400 }
        );
      }

      const scheduledDate =
        delayMinutes > 0
          ? new Date(Date.now() + delayMinutes * 60 * 1000)
          : scheduledForInput
          ? new Date(scheduledForInput)
          : new Date();

      const nowIso = new Date().toISOString();
      const newPost: InstagramPostRecord = {
        id: `IG-${Date.now().toString().slice(-6)}`,
        imageUrl,
        caption,
        productLabel,
        mode,
        status: 'AGENDADO',
        scheduledFor: scheduledDate.toISOString(),
        publishedAt: null,
        metaMediaId: null,
        errorMessage: null,
        createdAt: nowIso,
      };

      const isImmediate = Boolean(body?.publishNow) || scheduledDate.getTime() <= Date.now();
      const finalPost = isImmediate ? await executeSinglePost(newPost) : newPost;

      const current = await readPosts();
      const updated = [finalPost, ...current];
      await savePosts(updated);

      const { configured } = getMetaConfig();
      return NextResponse.json({
        success: true,
        post: finalPost,
        posts: updated,
        metaConfigured: configured,
        message:
          finalPost.status === 'PUBLICADO_REAL'
            ? `Publicado ao vivo no Instagram! ID Meta: ${finalPost.metaMediaId}`
            : finalPost.status === 'PUBLICADO_SIMULACAO'
            ? 'Post publicado no Preview 3×3 (Modo Simulação Seguro).'
            : finalPost.status === 'ERRO'
            ? `Erro na publicação real: ${finalPost.errorMessage}`
            : `Agendado pelo Agente para ${scheduledDate.toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })}.`,
      });
    }

    if (action === 'RUN_DUE_POSTS') {
      const { posts, publishedCount } = await processDuePosts();
      const { configured } = getMetaConfig();
      return NextResponse.json({
        success: true,
        posts,
        publishedCount,
        metaConfigured: configured,
      });
    }

    if (action === 'PUBLISH_NOW') {
      const id = String(body?.id || '');
      const current = await readPosts();
      let targetResult: InstagramPostRecord | null = null;
      const updated: InstagramPostRecord[] = [];

      for (const p of current) {
        if (p.id === id) {
          targetResult = await executeSinglePost(p);
          updated.push(targetResult);
        } else {
          updated.push(p);
        }
      }

      await savePosts(updated);
      return NextResponse.json({
        success: true,
        post: targetResult,
        posts: updated,
        message:
          targetResult?.status === 'PUBLICADO_REAL'
            ? `Publicado ao vivo no Instagram! ID Meta: ${targetResult.metaMediaId}`
            : targetResult?.status === 'ERRO'
            ? `Erro: ${targetResult.errorMessage}`
            : 'Publicado no Preview 3×3 (Modo Simulação).',
      });
    }

    if (action === 'DELETE_POST') {
      const id = String(body?.id || '');
      const current = await readPosts();
      const updated = current.filter((p) => p.id !== id);
      await savePosts(updated);
      return NextResponse.json({ success: true, posts: updated });
    }

    return NextResponse.json({ success: false, error: 'Ação desconhecida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro no Agente Publicador do Instagram.' },
      { status: 500 }
    );
  }
}
