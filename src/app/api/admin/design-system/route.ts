import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

const DEFAULT_DESIGN_SYSTEM = {
  theme: 'light',
  colors: {
    bg: '#FEFCF5',
    accent: '#FF4D1C',
    text_primary: '#111111',
    text_secondary: '#666666',
    border: 'rgba(0, 0, 0, 0.12)',
  },
  fonts: {
    title_family: 'Outfit',
    collection_title_family: 'Geostar',
    body_family: 'Plus Jakarta Sans',
    title_weight: '700',
    body_weight: '300',
  },
  effects: {
    border_width: '1px',
    backdrop_blur: '12px',
  },
};

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const [settings, activeColSetting] = await Promise.all([
      prisma.siteSettings.findUnique({ where: { config_key: 'design_system' } }),
      prisma.siteSettings.findUnique({ where: { config_key: 'active_collection' } }),
    ]);

    let activeCollection = null;
    const activeCollectionId = (activeColSetting?.config_value as any)?.collection_id as
      | string
      | undefined;
    if (activeCollectionId) {
      activeCollection = await prisma.collection.findUnique({ where: { id: activeCollectionId } });
    }
    if (!activeCollection) {
      activeCollection = await prisma.collection.findFirst({ orderBy: { created_at: 'desc' } });
    }

    const activeCollectionTitle = activeCollection
      ? `${activeCollection.name} ${activeCollection.season} ${activeCollection.year}`
      : 'Coleção Nova Era 2026';

    const dbVal = (settings?.config_value || {}) as Partial<typeof DEFAULT_DESIGN_SYSTEM>;
    const data = {
      ...DEFAULT_DESIGN_SYSTEM,
      ...dbVal,
      colors: { ...DEFAULT_DESIGN_SYSTEM.colors, ...(dbVal.colors || {}) },
      fonts: { ...DEFAULT_DESIGN_SYSTEM.fonts, ...(dbVal.fonts || {}) },
      effects: { ...DEFAULT_DESIGN_SYSTEM.effects, ...(dbVal.effects || {}) },
    };

    return NextResponse.json({
      success: true,
      data,
      activeCollectionTitle,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao carregar Design System.' },
      { status: 500 }
    );
  }
}
