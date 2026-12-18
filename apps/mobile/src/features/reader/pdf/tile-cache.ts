const TILE_SIZE = 512;
const MAX_CACHE_BYTES = 64 * 1024 * 1024;

type TileKey = string;

type CacheEntry = {
  key: TileKey;
  bytes: number;
  lastUsed: number;
};

export class TileCache {
  private entries = new Map<TileKey, CacheEntry>();
  private total = 0;

  constructor(private readonly maxBytes: number = MAX_CACHE_BYTES) {}

  static key(page: number, scale: number, tx: number, ty: number): TileKey {
    return `${page}:${scale.toFixed(3)}:${tx}:${ty}`;
  }

  get(key: TileKey): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    entry.lastUsed = Date.now();
    return true;
  }

  put(key: TileKey, bytes: number) {
    if (this.entries.has(key)) return;
    this.entries.set(key, { key, bytes, lastUsed: Date.now() });
    this.total += bytes;
    this.evict();
  }

  invalidatePage(page: number) {
    for (const [key, entry] of this.entries) {
      if (key.startsWith(`${page}:`)) {
        this.total -= entry.bytes;
        this.entries.delete(key);
      }
    }
  }

  clear() {
    this.entries.clear();
    this.total = 0;
  }

  get sizeBytes(): number {
    return this.total;
  }

  private evict() {
    while (this.total > this.maxBytes && this.entries.size > 0) {
      let oldest: CacheEntry | null = null;
      for (const entry of this.entries.values()) {
        if (!oldest || entry.lastUsed < oldest.lastUsed) oldest = entry;
      }
      if (!oldest) break;
      this.total -= oldest.bytes;
      this.entries.delete(oldest.key);
    }
  }
}

export { TILE_SIZE };
