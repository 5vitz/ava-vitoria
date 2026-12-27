export interface SupplierPrintBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SupplierStudioTemplate {
  id: string;
  name: string;
  shortName: string;
  technique: string;
  printWidthCm: number;
  printHeightCm: number;
  dpi: number;
  exportWidthPx: number;
  exportHeightPx: number;
  label: string;
  boxes: {
    tshirt: { front: SupplierPrintBox; back: SupplierPrintBox };
    cropped: { front: SupplierPrintBox; back: SupplierPrintBox };
    cap: { front: SupplierPrintBox; back: SupplierPrintBox };
  };
}

export const SUPPLIER_STUDIO_TEMPLATES: SupplierStudioTemplate[] = [
  {
    id: 'dimona_a3',
    name: 'Dimona — Silk HD / DTG (A3)',
    shortName: 'Dimona',
    technique: 'Silk HD / DTG',
    printWidthCm: 29,
    printHeightCm: 42,
    dpi: 300,
    exportWidthPx: 3508,
    exportHeightPx: 4961,
    label: 'Dimona A3 · 29×42 cm · 300 DPI (3508×4961 px)',
    boxes: {
      tshirt: {
        // Calibrado na escala real da Estonada Prime Tamanho G (55×72 cm) na nova Camiseta Mestre 4K (ribana 2 cm):
        // Prancha A3 29×42 cm -> 196×284 px (razão 0.6901), exatamente 4 dedos (~46px) abaixo da ribana da gola — 100% gêmeo ao Artístico e regra Dimona.
        front: { x: 202, y: 194, w: 196, h: 284 },
        back: { x: 202, y: 164, w: 196, h: 284 },
      },
      cropped: {
        front: { x: 190, y: 185, w: 220, h: 225 },
        back: { x: 190, y: 165, w: 220, h: 225 },
      },
      cap: {
        front: { x: 205, y: 270, w: 190, h: 105 },
        back: { x: 205, y: 270, w: 190, h: 105 },
      },
    },
  },
  {
    id: 'reserva_ink_dtg',
    name: 'Reserva INK — DTG Kornit',
    shortName: 'Reserva INK',
    technique: 'DTG Kornit',
    printWidthCm: 35,
    printHeightCm: 45,
    dpi: 300,
    exportWidthPx: 4200,
    exportHeightPx: 4800,
    label: 'Reserva INK · 35×45 cm · 300 DPI (4200×4800 px)',
    boxes: {
      tshirt: {
        front: { x: 170, y: 168, w: 260, h: 345 },
        back: { x: 170, y: 148, w: 260, h: 345 },
      },
      cropped: {
        front: { x: 180, y: 178, w: 240, h: 235 },
        back: { x: 180, y: 160, w: 240, h: 235 },
      },
      cap: {
        front: { x: 205, y: 270, w: 190, h: 105 },
        back: { x: 205, y: 270, w: 190, h: 105 },
      },
    },
  },
];

export function getSupplierTemplateById(id: string): SupplierStudioTemplate {
  return (
    SUPPLIER_STUDIO_TEMPLATES.find((t) => t.id === id) ||
    SUPPLIER_STUDIO_TEMPLATES[0]
  );
}
