import NativePdfium from './NativePdfium';
import { TileCache, TILE_SIZE } from './tile-cache';
import { makePdfLocator, pdfProgress } from '../../../domain/locator';
import type {
  DocumentInfo,
  Locator,
  OpenOptions,
  Rect,
  SearchHit,
  SearchOpts,
  SelectionPayload,
  TocEntry,
  Unsubscribe,
  ZoneId,
} from '../../../domain/reader-engine';
import type { PdfLocator } from '../../../domain/reader-engine';

type Listener<T> = Set<(value: T) => void>;

export class PdfEngine {
  readonly kind = 'pdf' as const;

  private pageCount = 0;
  private locator: PdfLocator | null = null;
  private info: DocumentInfo = { parseStatus: 'failed', warnings: ['not opened'] };
  private cache = new TileCache();
  private locatorListeners: Listener<PdfLocator> = new Set();
  private selectionListeners: Listener<SelectionPayload> = new Set();
  private zoneListeners: Listener<ZoneId> = new Set();
  private readyListeners: Listener<void> = new Set();

  async open(uri: string, opts: OpenOptions = {}): Promise<DocumentInfo> {
    const doc = await NativePdfium.open(uri);
    this.pageCount = doc.pageCount;
    const hasText = doc.hasTextLayer;
    this.info = {
      title: undefined,
      author: undefined,
      pageCount: doc.pageCount,
      parseStatus: 'ok',
      warnings: hasText ? [] : ['Text layer unavailable — OCR coming later'],
    };
    this.locator = opts.initialLocator?.kind === 'pdf'
      ? (opts.initialLocator as PdfLocator)
      : makePdfLocator(0, this.pageCount);
    this.readyListeners.forEach(cb => cb());
    return this.info;
  }

  async close(): Promise<void> {
    this.cache.clear();
    await NativePdfium.close();
    this.locator = null;
  }

  async goTo(loc: Locator): Promise<void> {
    if (loc.kind !== 'pdf') return;
    this.setLocator(loc as PdfLocator);
  }

  async next(): Promise<void> {
    if (this.locator && this.locator.page + 1 < this.pageCount) {
      this.setLocator(makePdfLocator(this.locator.page + 1, this.pageCount));
    }
  }

  async prev(): Promise<void> {
    if (this.locator && this.locator.page > 0) {
      this.setLocator(makePdfLocator(this.locator.page - 1, this.pageCount));
    }
  }

  async locatorAt(fraction: number): Promise<Locator> {
    const page = Math.min(
      this.pageCount - 1,
      Math.max(0, Math.floor(fraction * this.pageCount)),
    );
    return makePdfLocator(page, this.pageCount);
  }

  currentLocator(): PdfLocator {
    return this.locator ?? makePdfLocator(0, Math.max(1, this.pageCount));
  }

  async tableOfContents(): Promise<TocEntry[]> {
    return [];
  }

  async extractText(loc: Locator): Promise<string> {
    if (loc.kind !== 'pdf') return '';
    return NativePdfium.extractText(loc.page);
  }

  async *search(query: string, _opts?: SearchOpts): AsyncIterable<SearchHit> {
    if (!query) return;
    for (let page = 0; page < this.pageCount; page++) {
      const flat = await NativePdfium.searchPage(page, query);
      for (let i = 0; i + 3 < flat.length; i += 4) {
        const rect: Rect = {
          x: flat[i],
          y: flat[i + 1],
          width: flat[i + 2],
          height: flat[i + 3],
        };
        yield {
          locator: {
            kind: 'pdf',
            page,
            rect,
            totalProgression: pdfProgress(page, this.pageCount),
          },
          excerpt: query,
        };
      }
    }
  }

  async applyTheme(): Promise<void> {
    void 0;
  }

  async renderVisibleTiles(
    page: number,
    scale: number,
    _viewport: { width: number; height: number },
  ): Promise<string[]> {
    const size = await NativePdfium.pageSize(page);
    const tiles: string[] = [];
    const cols = Math.ceil(size.width * scale / TILE_SIZE);
    const rows = Math.ceil(size.height * scale / TILE_SIZE);
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const key = TileCache.key(page, scale, tx, ty);
        if (this.cache.get(key)) continue;
        const png = await NativePdfium.renderTile(
          page,
          scale,
          tx * TILE_SIZE / scale,
          ty * TILE_SIZE / scale,
          TILE_SIZE / scale,
          TILE_SIZE / scale,
        );
        this.cache.put(key, TILE_SIZE * TILE_SIZE * 4);
        tiles.push(png);
      }
    }
    return tiles;
  }

  on(event: 'locator-changed', cb: (l: Locator) => void): Unsubscribe;
  on(event: 'selection', cb: (s: SelectionPayload) => void): Unsubscribe;
  on(event: 'tap-zone', cb: (z: ZoneId) => void): Unsubscribe;
  on(event: 'layout-ready', cb: () => void): Unsubscribe;
  on(event: string, cb: (value: never) => void): Unsubscribe {
    if (event === 'locator-changed') {
      this.locatorListeners.add(cb as (l: PdfLocator) => void);
      return () => this.locatorListeners.delete(cb as (l: PdfLocator) => void);
    }
    if (event === 'selection') {
      this.selectionListeners.add(cb);
      return () => this.selectionListeners.delete(cb);
    }
    if (event === 'tap-zone') {
      this.zoneListeners.add(cb);
      return () => this.zoneListeners.delete(cb);
    }
    if (event === 'layout-ready') {
      this.readyListeners.add(cb as () => void);
      return () => this.readyListeners.delete(cb as () => void);
    }
    return () => undefined;
  }

  private setLocator(loc: PdfLocator) {
    this.locator = loc;
    this.locatorListeners.forEach(cb => cb(loc));
  }
}

export { PdfEngine as default };
