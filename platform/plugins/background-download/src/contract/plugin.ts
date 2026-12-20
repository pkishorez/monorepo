import type { PluginListenerHandle } from '@capacitor/core';

export type DownloadState =
  | 'queued'
  | 'running'
  | 'paused'
  | 'done'
  | 'failed'
  | 'cancelled';

export interface Download {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly state: DownloadState;
  readonly received: number;
  readonly total: number | null;
  readonly error: string | null;
}

export interface Support {
  readonly background: boolean;
}

export interface StartRequest {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly headers?: Record<string, string>;
  readonly whenDone?: {
    readonly title: string;
    readonly body: string;
    readonly data?: string;
  };
  readonly liveStatus?:
    | boolean
    | { readonly group?: string; readonly deepLink?: string };
}

export interface Source {
  readonly url: string | null;
  readonly type?: string | null;
}

export interface ReadRequest {
  readonly id: string;
  readonly offset: number;
  readonly length: number;
}

export interface Chunk {
  readonly data: string;
  readonly eof: boolean;
}

export type Reason = 'Unsupported' | 'Exists' | 'NotFound' | 'Failed';

export interface BackgroundDownloadPlugin {
  support(): Promise<Support>;
  start(request: StartRequest): Promise<Download>;
  get(options: { id: string }): Promise<{ download: Download | null }>;
  list(): Promise<{ downloads: Download[] }>;
  pause(options: { id: string }): Promise<void>;
  resume(options: { id: string }): Promise<Download>;
  cancel(options: { id: string }): Promise<void>;
  remove(options: { id: string }): Promise<void>;
  src(options: { id: string }): Promise<Source>;
  read(options: ReadRequest): Promise<Chunk>;
  addListener(
    eventName: 'change',
    listener: (download: Download) => void,
  ): Promise<PluginListenerHandle>;
}

export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}
