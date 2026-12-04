import { defineConfig } from 'vite';
import { pages } from './src/worker/app/vite.ts';

// Builds the Auth Worker's pages, a Kabuki Start app, into dist/worker/app:
// the browser's files in client/, and the server as one module in ssr/ that
// carries every dependency it uses. scripts/bundle-app.mts embeds the
// browser's files and pairs the server with the worker.
export default defineConfig({
  build: { outDir: 'dist/worker/app', emptyOutDir: false },
  // The Worker's own size counts against Cloudflare's script limit.
  environments: { ssr: { build: { minify: true } } },
  plugins: pages(),
});
