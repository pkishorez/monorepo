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
  /**
   * What iOS says when it finishes while the app is not on screen, even
   * with the app closed, if the person allowed notifications. `data` comes
   * back through `@kestack/plugin-notifications`' `tapped`. Android's own
   * download notification says it there; other platforms ignore it.
   */
  readonly whenDone?: {
    readonly title: string;
    readonly body: string;
    readonly data?: string;
  };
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

/** `eof`: no bytes follow this chunk. */
export interface Chunk {
  readonly data: string;
  readonly eof: boolean;
}

/** Why a call failed. Native code rejects with one of these as the error code. */
export type Reason = 'Unsupported' | 'Exists' | 'NotFound' | 'Failed';

/** The plugin's methods, as `registerPlugin('BackgroundDownload')` returns them. */
export interface BackgroundDownloadPlugin {
  support(): Promise<Support>;
  start(request: StartRequest): Promise<Download>;
  get(options: { id: string }): Promise<{ download: Download | null }>;
  list(): Promise<{ downloads: Download[] }>;
  cancel(options: { id: string }): Promise<void>;
  remove(options: { id: string }): Promise<void>;
  /**
   * A URL the page can load for a `done` download, or `url: null` when the
   * page cannot reach the file by URL (an iOS app that loads a live site):
   * then `read` it, and `type` is its MIME type when known.
   */
  src(options: { id: string }): Promise<Source>;
  /** Up to `length` bytes of a `done` download's file from `offset`, as base64. */
  read(options: ReadRequest): Promise<Chunk>;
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
