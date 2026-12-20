import type { PluginListenerHandle } from '@capacitor/core';

export type JobState = 'pending' | 'sending' | 'sent' | 'failed';

export type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Job {
  readonly id: string;
  readonly url: string;
  readonly method: Method;
  readonly headers: Record<string, string>;
  readonly body: string | null;
  readonly state: JobState;
  readonly attempts: number;
  readonly status: number | null;
  readonly error: string | null;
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

export interface Support {
  readonly background: boolean;
}

export type ErrorCode = 'Exists' | 'NotFound' | 'Failed';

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

export const PLUGIN_NAME = 'BackgroundSync';
