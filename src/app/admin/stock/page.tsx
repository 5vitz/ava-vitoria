import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

// A AVA Sem Limites opera 100% sob demanda (Print-on-Demand / Dimona).
// A tela legada de estoque manual foi aposentada e redireciona para o Grid Manager da Vitrine.
export default function RetiredStockPage() {
  redirect("/admin/grid-manager");
}
