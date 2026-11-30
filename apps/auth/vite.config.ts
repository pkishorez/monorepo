import { pages } from '@kestack/auth-toolkit/worker/vite';
import { defineConfig } from 'vite';

// Only under `alchemy dev`: the Auth Worker's pages, served from
// auth-toolkit's source. A deploy never runs Vite; see alchemy.run.ts.
// Vite's own CORS is off so a preflight reaches the Worker, which trusts
// every app origin; Vite's would refuse all but localhost.
export default defineConfig({
  server: { allowedHosts: ['auth.kishore.computer'], cors: false },
  plugins: pages(),
});
