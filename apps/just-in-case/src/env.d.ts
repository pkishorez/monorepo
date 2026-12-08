/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MODE?: string;
  readonly VITE_AUTH_URL: string;
  readonly VITE_VAULT_URL?: string;
}
