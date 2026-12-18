import type { ResolvedTheme, Theme, ThemeTokens } from './tokens';

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function deepMerge<T extends object>(base: T, ...layers: unknown[]): T {
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const layer of layers) {
    if (!isPlainObject(layer)) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (value === undefined) continue;
      const current = out[key];
      out[key] = isPlainObject(value) && isPlainObject(current)
        ? deepMerge(current, value)
        : value;
    }
  }
  return out as T;
}

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

export type ThemeLayer =
  | (DeepPartial<ThemeTokens> & { id?: string; isDark?: boolean })
  | null
  | undefined;

export function resolveTheme(
  builtin: Theme,
  ...overrides: ThemeLayer[]
): ResolvedTheme {
  const merged = deepMerge(
    builtin,
    ...overrides.filter((o): o is Partial<ThemeTokens> => isPlainObject(o)),
  );
  const isDark = overrides.some(o => o && 'isDark' in o && typeof o.isDark === 'boolean')
    ? Boolean((overrides.filter(Boolean).at(-1) as { isDark?: boolean })?.isDark)
    : builtin.isDark;
  const themeId = overrides.filter(Boolean).reduce<string>(
    (acc, o) => (o && 'id' in o && typeof o.id === 'string' ? o.id : acc),
    builtin.id,
  );
  return { ...merged, themeId, isDark };
}
