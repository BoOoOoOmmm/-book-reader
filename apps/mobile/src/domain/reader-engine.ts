export type Rect = { x: number; y: number; width: number; height: number };

export type EpubLocator = {
  kind: 'epub';
  href: string;
  progression: number;
  cfi?: string;
  totalProgression: number;
};

export type PdfLocator = {
  kind: 'pdf';
  page: number;
  rect?: Rect;
  totalProgression: number;
};

export type Locator = EpubLocator | PdfLocator;

export type ZoneId = 'left' | 'center' | 'right';

export type TocEntry = {
  label: string;
  href?: string;
  page?: number;
  subitems?: TocEntry[];
};

export type SearchOpts = { limit?: number; caseSensitive?: boolean };

export type SearchHit = {
  locator: Locator;
  excerpt: string;
};

export type OpenOptions = {
  initialLocator?: Locator;
  theme?: unknown;
};

export type DocumentInfo = {
  title?: string;
  author?: string;
  language?: string;
  coverUri?: string;
  pageCount?: number;
  parseStatus: 'ok' | 'partial' | 'failed';
  warnings: string[];
};

export type SelectionPayload = {
  anchor: unknown;
  text: string;
  rect: Rect;
};

export type Unsubscribe = () => void;

export interface ReaderEngine {
  open(uri: string, opts?: OpenOptions): Promise<DocumentInfo>;
  close(): Promise<void>;

  goTo(loc: Locator, animated?: boolean): Promise<void>;
  next(): Promise<void>;
  prev(): Promise<void>;
  locatorAt(fraction: number): Promise<Locator>;
  currentLocator(): Locator;

  tableOfContents(): Promise<TocEntry[]>;
  extractText(loc: Locator): Promise<string>;
  search(query: string, opts?: SearchOpts): AsyncIterable<SearchHit>;

  applyTheme(theme: unknown): Promise<void>;

  on(event: 'locator-changed', cb: (l: Locator) => void): Unsubscribe;
  on(event: 'selection', cb: (s: SelectionPayload) => void): Unsubscribe;
  on(event: 'tap-zone', cb: (z: ZoneId) => void): Unsubscribe;
  on(event: 'layout-ready', cb: () => void): Unsubscribe;
}
