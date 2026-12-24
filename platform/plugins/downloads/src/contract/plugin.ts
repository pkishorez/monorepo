import type { PluginListenerHandle } from '@capacitor/core';

export type DownloadState = 'Downloading' | 'Paused' | 'Done' | 'Failed';

export interface NativeDownload {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly state: DownloadState;
  readonly done: number;
  readonly total: number | null;
  readonly why: string | null;
}

export interface NativeList {
  readonly downloads: ReadonlyArray<NativeDownload>;
}

export interface StartRequest {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly sha256: string | null;
}

export interface Named {
  readonly id: string;
}

export type Reason = 'NotFound' | 'NotDone' | 'Failed';

export interface DownloadsPlugin {
  start(request: StartRequest): Promise<void>;
  pause(named: Named): Promise<void>;
  resume(named: Named): Promise<void>;
  remove(named: Named): Promise<void>;
  list(): Promise<NativeList>;
  url(named: Named): Promise<{ readonly url: string }>;
  addListener(
    event: 'list',
    listener: (list: NativeList) => void,
  ): Promise<PluginListenerHandle>;
}

export const PLUGIN_NAME = 'KestackDownloads';
