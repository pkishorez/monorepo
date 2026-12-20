import type { PluginListenerHandle } from '@capacitor/core';

export interface NativeFile {
  readonly path: string;
  readonly bytes: number;
}

export interface NativeVersion {
  readonly id: string;
  readonly builtAt: string | null;
  readonly downloadedAt: string | null;
  readonly files: ReadonlyArray<NativeFile>;
}

export type NativeChecked =
  | { readonly state: 'Latest' }
  | { readonly state: 'Downloading'; readonly version: string }
  | { readonly state: 'Downloaded'; readonly version: string }
  | { readonly state: 'NeedsNewerApp'; readonly version: string };

export type NativeStatus =
  | { readonly state: 'Idle' }
  | { readonly state: 'Checking' }
  | {
      readonly state: 'Downloading';
      readonly version: string;
      readonly done: number;
      readonly total: number;
    }
  | { readonly state: 'Downloaded'; readonly version: string }
  | { readonly state: 'NeedsNewerApp'; readonly version: string }
  | { readonly state: 'Failed'; readonly why: string };

export interface WebUpdatePlugin {
  current(): Promise<NativeVersion>;
  check(): Promise<NativeChecked>;
  switchToNew(): Promise<void>;
  status(): Promise<NativeStatus>;
  addListener(
    event: 'status',
    listener: (status: NativeStatus) => void,
  ): Promise<PluginListenerHandle>;
}

export const PLUGIN_NAME = 'KestackWebUpdate';

export const STATUS_EVENT = 'status';
