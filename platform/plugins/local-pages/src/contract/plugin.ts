export interface BundleFile {
  readonly path: string;
  readonly sha256: string;
  readonly size: number;
}

export interface BundleManifest {
  readonly name: string;
  readonly version: string;
  readonly entry: string;
  readonly files: ReadonlyArray<BundleFile>;
}

export interface InstallRequest {
  readonly name: string;
  readonly manifestUrl: string;
  readonly headers?: Readonly<Record<string, string>>;
}

export interface Installed {
  readonly name: string;
  readonly version: string;
  readonly installedAt: number;
  readonly fresh: boolean;
}

export interface Page {
  readonly name: string;
  readonly version: string;
  readonly installedAt: number;
  readonly url: string;
}

export type Missing = 'AppLacksSchemeHandler' | 'AppBoundDomains';

export interface Support {
  readonly available: boolean;
  readonly missing?: Missing;
}

export type Reason =
  | 'Unsupported'
  | 'Invalid'
  | 'NotFound'
  | 'Corrupt'
  | 'Failed';

export interface LocalPagesPlugin {
  support(): Promise<Support>;
  install(request: InstallRequest): Promise<Installed>;
  list(): Promise<{ pages: Page[] }>;
  remove(options: { name: string }): Promise<void>;
  urlFor(options: { name: string }): Promise<{ url: string }>;
  useHub(options: { name: string }): Promise<void>;
  resetHub(): Promise<void>;
  shown(): Promise<void>;
}

export const PLUGIN_NAME = 'LocalPages';

export class PluginError extends Error {
  constructor(
    readonly code: Reason,
    message: string,
  ) {
    super(message);
    this.name = 'PluginError';
  }
}
