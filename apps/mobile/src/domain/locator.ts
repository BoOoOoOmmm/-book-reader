import type { EpubLocator, Locator, PdfLocator, ZoneId } from './reader-engine';

export type SpineSection = {
  href: string;
  size: number;
};

export function pdfProgress(page: number, pageCount: number): number {
  if (pageCount <= 0) return 0;
  const p = Math.min(page, pageCount - 1);
  return clamp01((Math.max(0, p) + 1) / pageCount);
}

export function pdfPageAt(fraction: number, pageCount: number): number {
  if (pageCount <= 0) return 0;
  if (fraction <= 0) return 0;
  if (fraction >= 1) return pageCount - 1;
  return Math.min(pageCount - 1, Math.ceil(clamp01(fraction) * pageCount) - 1);
}

export function makePdfLocator(page: number, pageCount: number): PdfLocator {
  return {
    kind: 'pdf',
    page: Math.max(0, Math.min(page, pageCount - 1)),
    totalProgression: pdfProgress(page, pageCount),
  };
}

export function spineWeights(sections: SpineSection[]): number[] {
  const total = sections.reduce((sum, s) => sum + Math.max(0, s.size), 0);
  if (total <= 0) return sections.map(() => 0);
  const weights: number[] = [0];
  let sum = 0;
  for (const s of sections) {
    sum += Math.max(0, s.size);
    weights.push(sum / total);
  }
  return weights;
}

export function epubTotalProgression(
  weights: number[],
  sectionIndex: number,
  progression: number,
): number {
  if (sectionIndex < 0 || sectionIndex >= weights.length - 1) return 0;
  const start = weights[sectionIndex];
  const end = weights[sectionIndex + 1];
  return clamp01(start + (end - start) * clamp01(progression));
}

export function epubSectionAt(weights: number[], fraction: number): [number, number] {
  const f = clamp01(fraction);
  let index = 0;
  while (index < weights.length - 2 && weights[index + 1] <= f) index++;
  const start = weights[index];
  const end = weights[index + 1] ?? 1;
  const span = end - start;
  return [index, span > 0 ? clamp01((f - start) / span) : 0];
}

export function makeEpubLocator(
  sectionIndex: number,
  progression: number,
  weights: number[],
  hrefs: string[],
): EpubLocator {
  return {
    kind: 'epub',
    href: hrefs[sectionIndex] ?? `index:${Math.max(0, sectionIndex)}`,
    progression: clamp01(progression),
    totalProgression: epubTotalProgression(weights, sectionIndex, progression),
  };
}

export function tapZone(
  x: number,
  width: number,
  zoneWidths: { left: number; right: number } = { left: 0.3, right: 0.3 },
): ZoneId {
  const rel = clamp01(x / Math.max(1, width));
  if (rel < zoneWidths.left) return 'left';
  if (rel > 1 - zoneWidths.right) return 'right';
  return 'center';
}

export function sameSpot(a: Locator, b: Locator): boolean {
  return Math.abs(a.totalProgression - b.totalProgression) < 0.0005;
}

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.min(1, Math.max(0, v));
}
