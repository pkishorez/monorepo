export interface Support {
  readonly available: boolean;
}

export interface OpenRequest {
  readonly url: string;
  readonly scheme: string;
}

export type Reason = 'Unsupported' | 'Cancelled' | 'Failed';

export interface AuthSessionPlugin {
  support(): Promise<Support>;
  open(request: OpenRequest): Promise<{ url: string }>;
}

export const PLUGIN_NAME = 'AuthSession';

export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}
