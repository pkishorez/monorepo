/// <reference types="vite/client" />

/* The site's `VITE_*` env, which Alchemy sets and Vite inlines: where the API Worker is. */
interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}
