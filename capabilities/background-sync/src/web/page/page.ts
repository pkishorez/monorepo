import { WebPlugin } from '@capacitor/core';
import {
  WEB_NAME,
  type BackgroundSyncPlugin,
  type EnqueueRequest,
  type Job,
  type Support,
} from '../../plugin/index.ts';
import { openOutbox, type Left, type Outbox } from '../outbox/index.ts';
import { browserEnv, type PageEnv } from './browser.ts';

/**
 * The BackgroundSync plugin in a browser or PWA. Jobs go to the shared
 * IndexedDB outbox. With Background Sync, the service worker sends them even
 * after the page closes; the page also sends them itself on load, when the
 * network comes back and when it is shown again, so nothing waits on a worker
 * that lacks the plugin.
 */
export class BackgroundSyncWeb
  extends WebPlugin
  implements BackgroundSyncPlugin
{
  private readonly env: PageEnv;
  private readonly outbox: Outbox;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(env: PageEnv = browserEnv()) {
    super();
    this.env = env;
    this.outbox = openOutbox(env);
    this.outbox.subscribe((job) => this.notifyListeners('change', job));
    env.watch(() => void this.send());
    void this.send();
  }

  /**
   * Background only where a sync can be registered: a browser may have the
   * API yet refuse it (Electron: "Background Sync is disabled"). The tag
   * it registers only asks the worker to drain, which an empty outbox
   * ends at once.
   */
  async support(): Promise<Support> {
    return { background: await this.registerSync() };
  }

  async enqueue(request: EnqueueRequest): Promise<Job> {
    const job = await this.outbox.enqueue(request);
    // The worker sends it once the page is gone; while the page is open it
    // sends and retries too. The outbox lock keeps the two from sending twice.
    await this.registerSync();
    void this.send();
    return job;
  }

  async get({ id }: { id: string }): Promise<{ job: Job | null }> {
    return { job: await this.outbox.get(id) };
  }

  async list(): Promise<{ jobs: Job[] }> {
    return { jobs: [...(await this.outbox.list())] };
  }

  async remove({ id }: { id: string }): Promise<void> {
    await this.outbox.remove(id);
  }

  async flush(): Promise<void> {
    this.schedule(await this.outbox.drain({ all: true }));
  }

  /** Sends what is due, then wakes up again for the next backoff while the page is open. */
  private async send(): Promise<void> {
    try {
      const left = await this.outbox.drain();
      this.schedule(left);
      if (left.count > 0) await this.registerSync();
    } catch (error) {
      console.error('[BackgroundSync] drain failed', error);
    }
  }

  private schedule(left: Left): void {
    clearTimeout(this.timer);
    // Offline, nothing can be sent: the `online` watcher sends again when it is back.
    if (left.nextAt === null || this.env.online?.() === false) return;
    const delay = Math.max(0, left.nextAt - (this.env.now ?? Date.now)());
    this.timer = setTimeout(() => void this.send(), delay);
  }

  private async syncManager() {
    try {
      return (await this.env.registration())?.sync;
    } catch {
      return undefined;
    }
  }

  /** Asks the service worker to drain; false when Background Sync is missing or refused. */
  private async registerSync(): Promise<boolean> {
    const sync = await this.syncManager();
    if (sync === undefined) return false;
    try {
      await sync.register(WEB_NAME);
      return true;
    } catch {
      return false;
    }
  }
}
