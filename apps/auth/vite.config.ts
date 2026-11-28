import { pages } from '@kestack/auth-toolkit/worker/vite';
import { defineConfig } from 'vite';

// Only under `alchemy dev`: the Auth Worker's pages, served from
// auth-toolkit's source. A deploy never runs Vite; see alchemy.run.ts.
export default defineConfig({
  server: { allowedHosts: ['auth.kishore.computer'] },
  plugins: pages(),
});
