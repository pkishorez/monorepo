/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AUTH_URL: string;
  readonly VITE_CONNECT_URL?: string;
  readonly VITE_CONNECT_COMMAND?: string;
  readonly VITE_MODE?: string;
}
