import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite-plus';
import type { Plugin } from 'vite-plus';
import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { themeScript } from '@kestack/web-platform/theme/script';

const packed = (entry: Record<string, string>) => ({
  entry,
  format: 'esm' as const,
  platform: 'node' as const,
  minify: true,
  shims: true,
  dts: false,
  publint: false,
  outputOptions: { inlineDynamicImports: true },
  deps: {
    alwaysBundle: [/^(?!playwright-core)/],
    neverBundle: ['playwright-core'],
    onlyBundle: false as const,
  },
});

const theme = (): Plugin => ({
  name: 'devtools-theme',
  transformIndexHtml: () => [
    {
      tag: 'script',
      children: themeScript({ defaultTheme: 'dark' }),
      injectTo: 'head',
    },
  ],
});

export default defineConfig({
  build: {
    outDir: 'dist/ui',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
      },
    },
  },
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
  },
  plugins: [theme(), tailwindcss(), viteReact()],
  pack: [packed({ 'cli/main': 'src/cli/main.ts' })],
  test: {
    environment: 'jsdom',
  },
});
