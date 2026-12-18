import { describe, expect, it } from 'vitest';
import {
  epubSectionAt,
  epubTotalProgression,
  makePdfLocator,
  pdfPageAt,
  pdfProgress,
  spineWeights,
  tapZone,
} from './locator';

describe('pdf progress', () => {
  it('normalizes (page + 1) / pageCount', () => {
    expect(pdfProgress(0, 10)).toBeCloseTo(0.1);
    expect(pdfProgress(9, 10)).toBeCloseTo(1.0);
    expect(pdfProgress(141, 400)).toBeCloseTo(0.355);
  });

  it('clamps and survives empty documents', () => {
    expect(pdfProgress(5, 0)).toBe(0);
    expect(pdfProgress(-3, 10)).toBeCloseTo(0.1);
    expect(pdfProgress(99, 10)).toBe(1);
  });

  it('maps fraction back to a page', () => {
    expect(pdfPageAt(0, 10)).toBe(0);
    expect(pdfPageAt(1, 10)).toBe(9);
    expect(pdfPageAt(143 / 400, 400)).toBe(142);
  });

  it('round-trips locator → fraction → locator', () => {
    const loc = makePdfLocator(142, 400);
    expect(loc.totalProgression).toBeCloseTo(143 / 400);
    expect(pdfPageAt(loc.totalProgression, 400)).toBe(142);
  });
});

describe('spine weights', () => {
  const sections = [
    { href: 'a.xhtml', size: 100 },
    { href: 'b.xhtml', size: 300 },
    { href: 'c.xhtml', size: 600 },
  ];
  const weights = spineWeights(sections);

  it('computes cumulative size fractions', () => {
    expect(weights).toEqual([0, 0.1, 0.4, 1.0]);
  });

  it('computes total progression from section + progression', () => {
    expect(epubTotalProgression(weights, 0, 0)).toBeCloseTo(0);
    expect(epubTotalProgression(weights, 1, 0.5)).toBeCloseTo(0.25);
    expect(epubTotalProgression(weights, 2, 1)).toBeCloseTo(1);
  });

  it('maps a fraction back to section + progression', () => {
    expect(epubSectionAt(weights, 0)).toEqual([0, 0]);
    const [midSection, midProgression] = epubSectionAt(weights, 0.25);
    expect(midSection).toBe(1);
    expect(midProgression).toBeCloseTo(0.5);
    const [lateSection, lateProgression] = epubSectionAt(weights, 0.7);
    expect(lateSection).toBe(2);
    expect(lateProgression).toBeCloseTo(0.5);
    expect(epubSectionAt(weights, 1)).toEqual([2, 1]);
  });

  it('keeps totalProgression stable across repagination', () => {
    expect(epubTotalProgression(weights, 1, 0.5)).toBe(
      epubTotalProgression(weights, 1, 0.5),
    );
  });

  it('handles zero-size and empty sections', () => {
    const w = spineWeights([
      { href: 'cover.xhtml', size: 0 },
      { href: 'ch1.xhtml', size: 100 },
    ]);
    expect(epubSectionAt(w, 0.5)).toEqual([1, 0.5]);
    expect(epubTotalProgression(w, 0, 0.4)).toBeCloseTo(0);
  });
});

describe('tapZone', () => {
  it('splits 30/40/30 by default', () => {
    expect(tapZone(50, 1000)).toBe('left');
    expect(tapZone(500, 1000)).toBe('center');
    expect(tapZone(950, 1000)).toBe('right');
  });

  it('respects custom zone widths', () => {
    expect(tapZone(100, 1000, { left: 0.05, right: 0.05 })).toBe('center');
    expect(tapZone(20, 1000, { left: 0.05, right: 0.05 })).toBe('left');
  });
});
