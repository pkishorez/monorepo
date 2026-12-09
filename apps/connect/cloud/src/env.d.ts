/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTH_URL: string;
  readonly VITE_MODE?: string;
}

declare module '*?connect-shared' {
  const shared: Record<string, unknown>;
  export = shared;
}

declare module 'virtual:plugin-page/build' {
  const build: import('./server/page/build.ts').PageBuild;
  export default build;
}
