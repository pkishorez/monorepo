/// <reference types="vite/client" />

/* The site's `VITE_*` env, which Alchemy sets and Vite inlines: where the API Worker and the Auth Worker are. */
interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_AUTH_URL: string;
}
