import { describe, expect, it } from 'vitest';
import { deepMerge, resolveTheme } from './resolve';
import { WARM_PAPER } from './tokens';

describe('deepMerge', () => {
  it('merges nested objects without mutating the base', () => {
    const base = { a: { b: 1, c: 2 }, keep: true };
    const merged = deepMerge(base, { a: { b: 9 } });
    expect(merged).toEqual({ a: { b: 9, c: 2 }, keep: true });
    expect(base.a.b).toBe(1);
  });

  it('replaces arrays and primitives wholesale', () => {
    expect(deepMerge({ l: [1, 2] }, { l: [3] }).l).toEqual([3]);
    expect(deepMerge({ s: 'x' }, { s: 'y' }).s).toBe('y');
  });

  it('ignores undefined values in layers', () => {
    expect(deepMerge({ a: 1 }, { a: undefined }).a).toBe(1);
  });
});

describe('resolveTheme', () => {
  it('returns the builtin unchanged with no layers', () => {
    const t = resolveTheme(WARM_PAPER);
    expect(t.typography.fontSize).toBe(19);
    expect(t.themeId).toBe('warm-paper');
    expect(t.isDark).toBe(false);
  });

  it('applies per-book overrides over the builtin', () => {
    const t = resolveTheme(WARM_PAPER, {
      typography: { fontSize: 22, lineHeight: 1.4 },
    });
    expect(t.typography.fontSize).toBe(22);
    expect(t.typography.lineHeight).toBe(1.4);
    expect(t.typography.justify).toBe(true);
  });

  it('later layers win per key', () => {
    const t = resolveTheme(
      WARM_PAPER,
      { typography: { fontSize: 14 } },
      { typography: { fontSize: 28 } },
    );
    expect(t.typography.fontSize).toBe(28);
    expect(t.typography.fontFamily).toBe('Literata');
  });

  it('tracks theme identity and darkness from the last layer declaring them', () => {
    const t = resolveTheme(WARM_PAPER, { id: 'midnight', isDark: true });
    expect(t.themeId).toBe('midnight');
    expect(t.isDark).toBe(true);
    expect(t.colors.bg).toBe(WARM_PAPER.colors.bg);
  });

  it('tolerates null and undefined layers', () => {
    expect(() => resolveTheme(WARM_PAPER, null, undefined, { layout: { marginH: 8 } })).not.toThrow();
    expect(resolveTheme(WARM_PAPER, null, { layout: { marginH: 8 } }).layout.marginH).toBe(8);
  });
});
