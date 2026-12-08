/**
 * The raw Capacitor plugin: what the native code and the web implementation
 * both answer, in plain JSON. App code never sees it; the service wraps it.
 */
import type { PluginListenerHandle } from '@capacitor/core';

export type DownloadState =
  | 'queued'
  | 'running'
  | 'paused'
  | 'done'
  | 'failed'
  | 'cancelled';

export interface Download {
  /** Caller-chosen, unique. */
  readonly id: string;
  /** Absolute. */
  readonly url: string;
  readonly title: string;
  readonly state: DownloadState;
  /** Bytes received so far. */
  readonly received: number;
  /** Bytes in all, when the server said. */
  readonly total: number | null;
  readonly error: string | null;
}

/** `background: false` means a download runs only while the app is open. */
export interface Support {
  readonly background: boolean;
}

export interface StartRequest {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly headers?: Record<string, string>;
}

/** Why a call failed. Native code rejects with one of these as the error code. */
export type Reason = 'Unsupported' | 'Exists' | 'NotFound' | 'Failed';

const REASONS: ReadonlyArray<Reason> = [
  'Unsupported',
  'Exists',
  'NotFound',
  'Failed',
];

/** The plugin's methods, as `registerPlugin('BackgroundDownload')` returns them. */
export interface BackgroundDownloadPlugin {
  support(): Promise<Support>;
  start(request: StartRequest): Promise<Download>;
  get(options: { id: string }): Promise<{ download: Download | null }>;
  list(): Promise<{ downloads: Download[] }>;
  cancel(options: { id: string }): Promise<void>;
  remove(options: { id: string }): Promise<void>;
  src(options: { id: string }): Promise<{ url: string }>;
  addListener(
    eventName: 'change',
    listener: (download: Download) => void,
  ): Promise<PluginListenerHandle>;
}

/** How the web implementation rejects: the same shape Capacitor gives native rejections. */
export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}

/** The reason carried by any rejection: web or native. Unknown codes are `Failed`. */
export const reasonOf = (error: unknown): Reason => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  return REASONS.find((reason) => reason === code) ?? 'Failed';
};

/** A download that will not change any more. */
export const finished = (state: DownloadState): boolean =>
  state === 'done' || state === 'failed' || state === 'cancelled';
