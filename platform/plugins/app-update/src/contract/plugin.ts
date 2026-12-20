export interface NativeInfo {
  readonly version: string;
  readonly build: string;
  readonly channel: 'Store' | 'Testing' | 'Development';
  readonly plugins: Readonly<Record<string, string>>;
}

export type NativeCheck =
  | { readonly state: 'UpToDate' }
  | { readonly state: 'UpdateAvailable'; readonly version: string }
  | { readonly state: 'NotFromStore' };

export interface AppUpdatePlugin {
  info(): Promise<NativeInfo>;
  check(): Promise<NativeCheck>;
  openStore(): Promise<void>;
}

export const PLUGIN_NAME = 'KestackAppUpdate';
