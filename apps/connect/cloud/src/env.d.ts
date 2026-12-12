/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTH_URL: string;
  readonly VITE_CONNECT_URL?: string;
  readonly VITE_MODE?: string;
}

declare module 'virtual:connect/hub-files' {
  const files: ReadonlyArray<{
    readonly path: string;
    readonly sha256: string;
    readonly size: number;
  }>;
  export default files;
}

declare module 'virtual:connect/releases' {
  import type { ReleaseList } from '@kestack/connect-protocol/releases';

  const releases: ReleaseList;
  export default releases;
}
