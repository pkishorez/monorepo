import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { devtools } from '@kestack/web-platform/app/vite';
import { themeScript } from '@kestack/web-platform/theme/script';

const theme: Plugin = {
  name: 'connect-theme',
  transformIndexHtml: () => [
    {
      tag: 'script',
      children: themeScript({ defaultTheme: 'dark' }),
      injectTo: 'head',
    },
  ],
};

const fakeEntry: Plugin = {
  name: 'connect-fake-entry',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace('/src/start.tsx', '/src/fake.tsx'),
  },
};

export default defineConfig(({ mode }) => ({
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  server: {
    port: Number(process.env['PORT'] ?? 14503),
    strictPort: true,
    allowedHosts: ['.kishore.computer', '.trycloudflare.com'],
    proxy: {
      '/cloud': {
        target: 'http://localhost:14500',
        rewrite: (path) => path.replace(/^\/cloud/, ''),
      },
    },
  },
  plugins: [
    theme,
    tailwindcss(),
    viteReact(),
    devtools('http://127.0.0.1:14400'),
    ...(mode === 'fake' ? [fakeEntry] : []),
  ],
}));
