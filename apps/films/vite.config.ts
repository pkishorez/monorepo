import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { devtools } from '@kestack/web-platform/app/vite';
import { themeScript } from '@kestack/web-platform/theme/script';
import { source } from '../../vitest.shared.ts';

const theme: Plugin = {
  name: 'films-theme',
  transformIndexHtml: () => [
    {
      tag: 'script',
      children: themeScript({ defaultTheme: 'light' }),
      injectTo: 'head',
    },
  ],
};

const fakeEntry: Plugin = {
  name: 'films-fake-entry',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace('/src/start.tsx', '/src/fake.tsx'),
  },
};

export default defineConfig(({ mode }) => ({
  resolve: {
    dedupe: ['effect', 'react', 'react-dom', 'three'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  ssr: source.ssr,
  server: {
    port: Number(process.env['PORT'] ?? 14504),
    strictPort: true,
    allowedHosts: ['.kishore.computer'],
  },
  optimizeDeps: { entries: ['index.html', 'render.html'] },
  plugins: [
    theme,
    tailwindcss(),
    viteReact(),
    devtools('http://127.0.0.1:14400'),
    ...(mode === 'fake' ? [fakeEntry] : []),
  ],
}));
