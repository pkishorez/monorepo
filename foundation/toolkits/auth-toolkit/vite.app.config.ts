import { defineConfig } from 'vite';
import { pages } from './src/worker/vite.ts';

export default defineConfig({
  build: { outDir: 'dist/worker', emptyOutDir: false },
  environments: { ssr: { build: { minify: true } } },
  plugins: pages(),
});
