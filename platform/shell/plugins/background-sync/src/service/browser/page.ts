import { WebPlugin } from '@capacitor/core';
import type {
  BackgroundSyncPlugin,
  EnqueueRequest,
  Job,
  Support,
} from '../../contract/index.ts';
import {
  openOutbox,
  WEB_NAME,
  type Left,
  type Outbox,
} from './outbox/index.ts';
import { browserEnv, type PageEnv } from './browser.ts';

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

  async support(): Promise<Support> {
    return { background: await this.registerSync() };
  }

  async enqueue(request: EnqueueRequest): Promise<Job> {
    const job = await this.outbox.enqueue(request);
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
