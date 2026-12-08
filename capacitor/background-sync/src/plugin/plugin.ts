import type { PluginListenerHandle } from '@capacitor/core';

/**
 * What every implementation of the BackgroundSync plugin agrees on: the job
 * shape, the raw plugin calls, and the names shared by the page, the service
 * worker and the native code.
 */

export type JobState = 'pending' | 'sending' | 'sent' | 'failed';

export type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Job {
  /** Caller-chosen; sent as header `Idempotency-Key`. */
  readonly id: string;
  readonly url: string;
  readonly method: Method;
  readonly headers: Record<string, string>;
  readonly body: string | null;
  readonly state: JobState;
  readonly attempts: number;
  /** Last HTTP status. */
  readonly status: number | null;
  readonly error: string | null;
  /** Epoch ms. */
  readonly createdAt: number;
  readonly sentAt: number | null;
}

export interface EnqueueRequest {
  readonly id: string;
  readonly url: string;
  readonly method?: Method;
  readonly headers?: Record<string, string>;
  readonly body?: string;
}

/** `background: false` means jobs are sent only while the app is open. */
export interface Support {
  readonly background: boolean;
}

/** The `code` a raw plugin call rejects with. */
export type ErrorCode = 'Exists' | 'NotFound' | 'Failed';

/** The raw Capacitor plugin: plain JSON in and out, the same on every platform. */
export interface BackgroundSyncPlugin {
  support(): Promise<Support>;
  enqueue(request: EnqueueRequest): Promise<Job>;
  get(options: { id: string }): Promise<{ job: Job | null }>;
  list(): Promise<{ jobs: Job[] }>;
  remove(options: { id: string }): Promise<void>;
  flush(): Promise<void>;
  addListener(
    eventName: 'change',
    listener: (job: Job) => void,
  ): Promise<PluginListenerHandle>;
}

/** The Capacitor plugin name, also the iOS and Android class's `jsName`. */
export const PLUGIN_NAME = 'BackgroundSync';

/** IndexedDB database, BroadcastChannel, Web Lock and sync tag on the web. */
export const WEB_NAME = 'kestack-background-sync';

/** The header the job id is sent under, so the server can drop repeats. */
export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
