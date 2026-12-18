// Motor puro de geometria, hit-test e manipulação de N camadas (zero dependência de React/DOM)

import type { StudioBox, StudioRect } from './layerTypes';

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export function computeRectFromAspect(
  box: StudioBox,
  naturalW: number,
  naturalH: number,
  cfg: { xPercent: number; yPercent: number; scalePercent: number }
): StudioRect {
  const safeW = Math.max(1, naturalW);
  const safeH = Math.max(1, naturalH);
  const ratio = safeW / safeH;

  let drawW = box.w * (Math.max(4, Math.min(100, cfg.scalePercent)) / 100);
  let drawH = drawW / ratio;
  if (drawH > box.h) {
    drawH = box.h;
    drawW = drawH * ratio;
  }

  const desiredCx = box.x + (cfg.xPercent / 100) * box.w;
  const desiredCy = box.y + (cfg.yPercent / 100) * box.h;
  const minCx = box.x + drawW / 2;
  const maxCx = box.x + box.w - drawW / 2;
  const minCy = box.y + drawH / 2;
  const maxCy = box.y + box.h - drawH / 2;

  const cx = minCx <= maxCx ? Math.max(minCx, Math.min(maxCx, desiredCx)) : box.x + box.w / 2;
  const cy = minCy <= maxCy ? Math.max(minCy, Math.min(maxCy, desiredCy)) : box.y + box.h / 2;

  return {
    x: cx - drawW / 2,
    y: cy - drawH / 2,
    w: drawW,
    h: drawH,
    cx,
    cy,
  };
}

export function computeMultiUnionRect(rects: StudioRect[]): StudioRect | null {
  if (rects.length === 0) return null;
  let minX = rects[0].x;
  let minY = rects[0].y;
  let maxX = rects[0].x + rects[0].w;
  let maxY = rects[0].y + rects[0].h;

  for (let i = 1; i < rects.length; i++) {
    const r = rects[i];
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.w > maxX) maxX = r.x + r.w;
    if (r.y + r.h > maxY) maxY = r.y + r.h;
  }

  const w = maxX - minX;
  const h = maxY - minY;
  return { x: minX, y: minY, w, h, cx: minX + w / 2, cy: minY + h / 2 };
}

export function hitTestCornerHandle(
  px: number,
  py: number,
  rect: StudioBox | null,
  zoomLevel: number
): ResizeCorner | null {
  if (!rect) return null;
  const zoomAdjusted = 13 / Math.sqrt(Math.max(1, zoomLevel));
  const maxCornerRadius = Math.min(rect.w, rect.h) * 0.28;
  const hitRadius = Math.max(5, Math.min(zoomAdjusted, Math.max(6, maxCornerRadius)));

  const corners: Array<{ key: ResizeCorner; x: number; y: number }> = [
    { key: 'nw', x: rect.x, y: rect.y },
    { key: 'ne', x: rect.x + rect.w, y: rect.y },
    { key: 'sw', x: rect.x, y: rect.y + rect.h },
    { key: 'se', x: rect.x + rect.w, y: rect.y + rect.h },
  ];

  for (const c of corners) {
    if (Math.abs(px - c.x) <= hitRadius && Math.abs(py - c.y) <= hitRadius) {
      return c.key;
    }
  }
  return null;
}

export function isPointInsideBox(px: number, py: number, rect: StudioBox | null): boolean {
  if (!rect) return false;
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function computeAnchorForCorner(
  rect: StudioBox,
  corner: ResizeCorner
): { anchorX: number; anchorY: number } {
  return {
    anchorX: corner === 'nw' || corner === 'sw' ? rect.x + rect.w : rect.x,
    anchorY: corner === 'nw' || corner === 'ne' ? rect.y + rect.h : rect.y,
  };
}

export function computeResizedPlacement(params: {
  px: number;
  py: number;
  box: StudioBox;
  corner: ResizeCorner;
  anchorX: number;
  anchorY: number;
  aspect: number; // h / w
  minWidthRatio?: number;
}): { scalePercent: number; xPercent: number; yPercent: number; nextW: number; nextH: number } {
  const { px, py, box, corner, anchorX, anchorY, aspect, minWidthRatio = 0.06 } = params;
  const signX = corner === 'ne' || corner === 'se' ? 1 : -1;
  const signY = corner === 'sw' || corner === 'se' ? 1 : -1;

  const rawW = (px - anchorX) * signX;
  const rawH = (py - anchorY) * signY;
  const safeAspect = Math.max(0.04, aspect);
  const candidateW = Math.max(rawW, rawH / safeAspect);

  const maxAvailW = signX > 0 ? box.x + box.w - anchorX : anchorX - box.x;
  const maxAvailH = signY > 0 ? box.y + box.h - anchorY : anchorY - box.y;
  const maxW = Math.max(12, Math.min(box.w, maxAvailW, maxAvailH / safeAspect));
  const minW = Math.max(12, box.w * minWidthRatio);

  const nextW = Math.max(minW, Math.min(maxW, candidateW));
  const nextH = nextW * safeAspect;
  const nextCx = anchorX + signX * (nextW / 2);
  const nextCy = anchorY + signY * (nextH / 2);

  return {
    scalePercent: Number(((nextW / box.w) * 100).toFixed(1)),
    xPercent: Number((((nextCx - box.x) / box.w) * 100).toFixed(1)),
    yPercent: Number((((nextCy - box.y) / box.h) * 100).toFixed(1)),
    nextW,
    nextH,
  };
}
