export interface NativeApp {
  readonly scheme: string;
  readonly name: string;
  readonly version: string;
}

export interface OpenRequest {
  readonly url: string;
  readonly scheme: string;
}

export type Reason = 'Cancelled' | 'Failed';

export interface AccountsPlugin {
  app(): Promise<NativeApp>;
  open(request: OpenRequest): Promise<{ url: string }>;
}

export const PLUGIN_NAME = 'KestackAccounts';

export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}
