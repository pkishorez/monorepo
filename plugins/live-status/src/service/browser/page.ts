import { WebPlugin } from '@capacitor/core';
import type {
  LiveStatusEndOptions,
  LiveStatusEntry,
  LiveStatusInput,
  LiveStatusPlugin,
  LiveStatusTheme,
  RawSupport,
} from '../../contract/index.ts';
import { formatBodySummary, normalizeEntry } from '../../shared/index.ts';

const CHANNEL_NAME = 'kestack-live-status';

type WireMessage =
  | { readonly type: 'upsert'; readonly entry: LiveStatusEntry }
  | { readonly type: 'remove'; readonly id: string };

const notifyIfHidden = (entry: LiveStatusEntry) => {
  if (
    typeof document === 'undefined' ||
    document.visibilityState !== 'hidden'
  ) {
    return;
  }
  const Api = (globalThis as { readonly Notification?: typeof Notification })
    .Notification;
  if (Api === undefined || Api.permission !== 'granted') return;
  try {
    new Api(entry.title, {
      body: entry.subtitle ?? formatBodySummary(entry),
      tag: `kestack-live-status:${entry.id}`,
    });
  } catch {
    return;
  }
};

export class LiveStatusWeb extends WebPlugin implements LiveStatusPlugin {
  private readonly entries = new Map<string, LiveStatusEntry>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly channel: BroadcastChannel | null;

  constructor() {
    super();
    this.channel =
      typeof BroadcastChannel === 'function'
        ? new BroadcastChannel(CHANNEL_NAME)
        : null;
    if (this.channel !== null) {
      this.channel.onmessage = ({ data }: MessageEvent<WireMessage>) => {
        if (data.type === 'upsert') {
          this.clearTimer(data.entry.id);
          this.entries.set(data.entry.id, data.entry);
          this.broadcast();
        } else if (data.type === 'remove') {
          this.clearTimer(data.id);
          if (this.entries.delete(data.id)) this.broadcast();
        }
      };
    }
  }

  async support(): Promise<RawSupport> {
    return { surface: 'in-app', permission: 'granted' };
  }

  async requestPermission(): Promise<RawSupport> {
    return this.support();
  }

  async setTheme(_theme: LiveStatusTheme): Promise<void> {}

  async upsert(input: LiveStatusInput): Promise<LiveStatusEntry> {
    this.clearTimer(input.id);
    const previous = this.entries.get(input.id);
    const entry = normalizeEntry(input);
    this.entries.set(entry.id, entry);
    this.channel?.postMessage({ type: 'upsert', entry } satisfies WireMessage);
    this.broadcast();
    if (
      (entry.state === 'done' || entry.state === 'failed') &&
      previous?.state !== entry.state
    ) {
      notifyIfHidden(entry);
    }
    return entry;
  }

  async end(options: LiveStatusEndOptions): Promise<void> {
    this.clearTimer(options.id);
    const current = this.entries.get(options.id);
    const delay = options.dismissAfterMs ?? 0;
    if (current !== undefined && delay > 0) {
      const finished: LiveStatusEntry = {
        ...current,
        title: options.title ?? current.title,
        subtitle: options.subtitle ?? current.subtitle,
        state: options.state ?? 'done',
        updatedAt: Date.now(),
      };
      this.entries.set(finished.id, finished);
      this.channel?.postMessage({
        type: 'upsert',
        entry: finished,
      } satisfies WireMessage);
      this.broadcast();
      notifyIfHidden(finished);
      this.timers.set(
        finished.id,
        setTimeout(() => {
          this.timers.delete(finished.id);
          if (this.entries.delete(finished.id)) {
            this.channel?.postMessage({
              type: 'remove',
              id: finished.id,
            } satisfies WireMessage);
            this.broadcast();
          }
        }, delay),
      );
      return;
    }
    if (this.entries.delete(options.id)) {
      this.channel?.postMessage({
        type: 'remove',
        id: options.id,
      } satisfies WireMessage);
      this.broadcast();
    }
  }

  async list(): Promise<{ entries: LiveStatusEntry[] }> {
    return { entries: this.sorted() };
  }

  private sorted(): LiveStatusEntry[] {
    return [...this.entries.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  private broadcast() {
    this.notifyListeners('change', { entries: this.sorted() });
  }

  private clearTimer(id: string) {
    const timer = this.timers.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }
}
