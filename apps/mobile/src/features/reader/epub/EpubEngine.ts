import { WebView } from 'react-native-webview';
import { EpubBridge } from 'epub-engine';
import type {
  BridgeDocumentInfo,
  BridgeTocEntry,
  FromWebview,
  ToWebview,
} from 'epub-engine';
import type { ResolvedTheme } from 'theme-schema';
import type {
  DocumentInfo,
  EpubLocator,
  Locator,
  OpenOptions,
  SearchHit,
  SearchOpts,
  SelectionPayload,
  TocEntry,
  Unsubscribe,
  ZoneId,
} from '../../../domain/reader-engine';
import type { ReaderEngine } from '../../../domain/reader-engine';
import { tapZone } from '../../../domain/locator';

type Listener<T> = Set<(value: T) => void>;

export class EpubEngine implements ReaderEngine {
  readonly kind = 'epub' as const;

  private bridge: EpubBridge | null = null;
  private webview: WebView | null = null;
  private locator: EpubLocator | null = null;
  private toc: TocEntry[] = [];
  private info: DocumentInfo = {
    parseStatus: 'failed',
    warnings: ['not opened'],
  };
  private locatorListeners: Listener<EpubLocator> = new Set();
  private selectionListeners: Listener<SelectionPayload> = new Set();
  private zoneListeners: Listener<ZoneId> = new Set();
  private readyListeners: Listener<void> = new Set();

  mountWebView(webview: WebView) {
    this.webview = webview;
    this.bridge = new EpubBridge(msg => this.post(msg));
    this.wireEvents();
  }

  handleMessage(raw: string) {
    this.bridge?.receive(raw);
  }

  private wireEvents() {
    if (!this.bridge) return;
    this.bridge.on('relocated', msg => {
      this.locator = { kind: 'epub', ...msg.locator };
      this.locatorListeners.forEach(cb => cb(this.locator!));
    });
    this.bridge.on('ready', msg => {
      this.info = toDocumentInfo(msg.info);
      this.toc = msg.toc.map(toTocEntry);
      this.readyListeners.forEach(cb => cb());
    });
    this.bridge.on('selected', msg => {
      const payload: SelectionPayload = {
        anchor: msg.anchor,
        text: msg.text,
        rect: msg.rect,
      };
      this.selectionListeners.forEach(cb => cb(payload));
    });
    this.bridge.on('tap', msg => {
      this.zoneListeners.forEach(cb => cb(tapZone(msg.x, msg.w)));
    });
    this.bridge.on('error', msg => {
      this.info = {
        ...this.info,
        parseStatus: msg.recoverable ? this.info.parseStatus : 'failed',
        warnings: [...this.info.warnings, msg.code],
      };
    });
  }

  private post(msg: ToWebview) {
    this.webview?.injectJavaScript(
      `window.__readerHost && window.__readerHost.handle(${JSON.stringify(
        JSON.stringify(msg),
      )}); true;`,
    );
  }

  async open(uri: string, opts: OpenOptions = {}): Promise<DocumentInfo> {
    if (!this.bridge || !this.webview) {
      throw new Error('EpubEngine: call mountWebView() before open()');
    }
    const data = await readBase64(uri);
    const id = this.bridge.allocateId();
    const ready = new Promise<FromWebview>(resolve => {
      const off = this.bridge!.on('ready', msg => {
        if (msg.id === id) {
          off();
          resolve(msg);
        }
      });
    });
    this.bridge.send({
      t: 'open',
      id,
      data,
      theme: (opts.theme as ResolvedTheme) ?? ({} as ResolvedTheme),
    });
    await Promise.race([
      ready,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('EPUB open timed out')), 20000),
      ),
    ]);
    if (opts.initialLocator) {
      await this.goTo(opts.initialLocator);
    }
    return this.info;
  }

  async close(): Promise<void> {
    this.bridge = null;
    this.webview = null;
    this.locator = null;
  }

  async goTo(loc: Locator): Promise<void> {
    if (loc.kind !== 'epub') return;
    this.bridge?.send({
      t: 'goTo',
      locator: { href: loc.href, progression: loc.progression },
    });
  }

  async next(): Promise<void> {
    this.bridge?.send({ t: 'next' });
  }

  async prev(): Promise<void> {
    this.bridge?.send({ t: 'prev' });
  }

  async locatorAt(fraction: number): Promise<Locator> {
    const id = this.bridge?.allocateId() ?? 0;
    const msg = await this.bridge?.request({
      t: 'locatorAt',
      id,
      fraction,
    });
    if (!msg || msg.t !== 'locatorAt') throw new Error('locatorAt failed');
    return { kind: 'epub', ...msg.locator };
  }

  currentLocator(): EpubLocator {
    if (!this.locator) {
      return {
        kind: 'epub',
        href: 'index:0',
        progression: 0,
        totalProgression: 0,
      };
    }
    return this.locator;
  }

  async tableOfContents(): Promise<TocEntry[]> {
    return this.toc;
  }

  async extractText(): Promise<string> {
    return '';
  }

  async *search(
    query: string,
    _opts?: SearchOpts,
  ): AsyncIterable<SearchHit> {
    const id = `${Date.now()}`;
    const queue: SearchHit[] = [];
    let done = false;
    const offHit = this.bridge?.on('searchHit', msg => {
      if (msg.id !== id) return;
      queue.push({
        locator: { kind: 'epub', ...msg.locator },
        excerpt: msg.excerpt,
      });
    });
    const offDone = this.bridge?.on('searchDone', msg => {
      if (msg.id !== id) return;
      done = true;
    });
    this.bridge?.send({ t: 'search', q: query, id });
    try {
      while (!done || queue.length) {
        const hit = queue.shift();
        if (hit) {
          yield hit;
        } else if (!done) {
          await new Promise(r => setTimeout(r, 50));
        }
      }
    } finally {
      offHit?.();
      offDone?.();
    }
  }

  async applyTheme(theme: ResolvedTheme): Promise<void> {
    this.bridge?.send({ t: 'theme', theme });
  }

  on(event: 'locator-changed', cb: (l: Locator) => void): Unsubscribe;
  on(event: 'selection', cb: (s: SelectionPayload) => void): Unsubscribe;
  on(event: 'tap-zone', cb: (z: ZoneId) => void): Unsubscribe;
  on(event: 'layout-ready', cb: () => void): Unsubscribe;
  on(event: string, cb: (value: never) => void): Unsubscribe {
    if (event === 'locator-changed') {
      this.locatorListeners.add(cb as (l: EpubLocator) => void);
      return () => this.locatorListeners.delete(cb as (l: EpubLocator) => void);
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
}

function toDocumentInfo(info: BridgeDocumentInfo): DocumentInfo {
  return {
    title: info.title,
    author: info.author,
    language: info.language,
    parseStatus: info.parseStatus,
    warnings: info.warnings,
  };
}

function toTocEntry(entry: BridgeTocEntry): TocEntry {
  return {
    label: entry.label,
    href: entry.href,
    subitems: entry.subitems?.map(toTocEntry),
  };
}

async function readBase64(uri: string): Promise<string> {
  const { readAsStringAsync, EncodingType } = await import('expo-file-system');
  return readAsStringAsync(uri, { encoding: EncodingType.Base64 });
}

export { EpubEngine as default };
