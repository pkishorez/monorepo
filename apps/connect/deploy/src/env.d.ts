/// <reference types="vite/client" />

declare module 'virtual:connect/hub-files' {
  const files: ReadonlyArray<{
    readonly path: string;
    readonly sha256: string;
    readonly size: number;
  }>;
  export default files;
}

declare module 'virtual:connect/releases' {
  import type { ReleaseList } from '@kestack/connect-cloud-contract/releases';

  const releases: ReleaseList;
  export default releases;
}
