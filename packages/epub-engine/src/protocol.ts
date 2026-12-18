import type { ResolvedTheme } from 'theme-schema';

export type EpubAnchor = {
  href: string;
  cfi?: string;
  quote: string;
  prefix?: string;
  suffix?: string;
  start?: number;
  end?: number;
};

export type BridgeTocEntry = {
  label: string;
  href: string;
  subitems?: BridgeTocEntry[];
};

export type BridgeDocumentInfo = {
  title?: string;
  author?: string;
  language?: string;
  parseStatus: 'ok' | 'partial' | 'failed';
  warnings: string[];
};

export type ToWebview =
  | { t: 'open'; id: number; data: string; theme: ResolvedTheme }
  | { t: 'goTo'; locator: { href: string; progression: number } }
  | { t: 'next' }
  | { t: 'prev' }
  | { t: 'locatorAt'; id: number; fraction: number }
  | { t: 'theme'; theme: ResolvedTheme }
  | { t: 'search'; q: string; id: string }
  | { t: 'highlight'; anchor: EpubAnchor; color: string };

export type EpubLocatorPayload = {
  href: string;
  progression: number;
  cfi?: string;
  totalProgression: number;
};

export type FromWebview =
  | { t: 'ready'; id: number; info: BridgeDocumentInfo; toc: BridgeTocEntry[] }
  | { t: 'relocated'; locator: EpubLocatorPayload }
  | { t: 'locatorAt'; id: number; locator: EpubLocatorPayload }
  | { t: 'selected'; anchor: EpubAnchor; text: string; rect: { x: number; y: number; width: number; height: number } }
  | { t: 'tap'; x: number; y: number; w: number; h: number }
  | { t: 'searchHit'; id: string; locator: EpubLocatorPayload; excerpt: string }
  | { t: 'searchDone'; id: string }
  | { t: 'error'; code: string; recoverable: boolean };

export function isFromWebview(value: unknown): value is FromWebview {
  if (typeof value !== 'object' || value === null) return false;
  const t = (value as { t?: unknown }).t;
  return (
    t === 'ready' || t === 'relocated' || t === 'locatorAt' || t === 'selected' ||
    t === 'tap' || t === 'searchHit' || t === 'searchDone' || t === 'error'
  );
}
