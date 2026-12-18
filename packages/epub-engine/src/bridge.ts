import { isFromWebview } from './protocol';
import type { FromWebview, ToWebview } from './protocol';

type Handler = (msg: FromWebview) => void;

export class EpubBridge {
  private nextId = 1;
  private pending = new Map<number, (msg: FromWebview) => void>();
  private handlers = new Map<FromWebview['t'], Set<Handler>>();

  constructor(
    private readonly post: (msg: ToWebview) => void,
  ) {}

  receive(raw: string) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    if (!isFromWebview(parsed)) return;
    if ('id' in parsed && typeof parsed.id === 'number') {
      const resolve = this.pending.get(parsed.id);
      if (resolve && (parsed.t === 'ready' || parsed.t === 'locatorAt')) {
        this.pending.delete(parsed.id);
        resolve(parsed);
      }
    }
    this.handlers.get(parsed.t)?.forEach(h => h(parsed));
  }

  send(msg: ToWebview) {
    this.post(msg);
  }

  request<T extends FromWebview & { id: number }>(msg: Omit<ToWebview, 'id'> & { id: number }): Promise<T> {
    return new Promise((resolve, reject) => {
      this.pending.set(msg.id, resolve as (msg: FromWebview) => void);
      this.post(msg as ToWebview);
      setTimeout(() => {
        if (this.pending.delete(msg.id)) reject(new Error(`bridge timeout: ${msg.t}`));
      }, 15000);
    });
  }

  on<T extends FromWebview['t']>(type: T, cb: (msg: Extract<FromWebview, { t: T }>) => void): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(cb as Handler);
    return () => set?.delete(cb as Handler);
  }

  allocateId(): number {
    return this.nextId++;
  }
}
