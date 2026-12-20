import { NextResponse } from 'next/server';
import {
  getDimonaSkuStatus,
  getActiveDimonaSkuTable,
  auditDimonaSpreadsheet,
  applyDimonaSkuTable,
  rollbackDimonaSkuTable,
} from '@/lib/dimonaSkuStore';
import { requireAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    return NextResponse.json({
      success: true,
      status: getDimonaSkuStatus(),
      table: getActiveDimonaSkuTable(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Erro ao consultar catálogo de SKUs Dimona.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const mode = String(formData.get('mode') || 'audit').toLowerCase();

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { success: false, error: 'Nenhum arquivo .xlsx ou .csv foi enviado.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const report = auditDimonaSpreadsheet(buffer, file.name);

    if (mode === 'apply') {
      if (!report.compatible || !report.parsedTable) {
        return NextResponse.json(
          {
            success: false,
            error: report.blockReason || 'Planilha incompatível. Atualização bloqueada por segurança.',
            report: { ...report, parsedTable: undefined },
          },
          { status: 400 }
        );
      }

      const status = applyDimonaSkuTable(report.parsedTable, file.name);
      return NextResponse.json({
        success: true,
        message: `Catálogo Dimona atualizado com sucesso (${status.totalSkus} SKUs ativos). Backup anterior salvo automaticamente.`,
        status,
        report: { ...report, parsedTable: undefined },
      });
    }

    // Modo padrão: Dry-Run / Auditoria (não grava nada)
    return NextResponse.json({
      success: true,
      report: { ...report, parsedTable: undefined },
      status: getDimonaSkuStatus(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Falha ao processar planilha Dimona.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const authErr = await requireAdminSession();
  if (authErr) return authErr;
  try {
    const body = await request.json();
    if (body?.action === 'ROLLBACK') {
      const status = rollbackDimonaSkuTable();
      return NextResponse.json({
        success: true,
        message: `Backup restaurado com sucesso (${status.totalSkus} SKUs ativos).`,
        status,
      });
    }
    return NextResponse.json({ success: false, error: 'Ação inválida.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Falha ao restaurar backup.' },
      { status: 400 }
    );
  }
}
