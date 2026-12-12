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
