import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import type { Plugin } from 'vite';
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
    handler: (html) => html.replace('/ui/start.tsx', '/ui/fake.tsx'),
  },
};

export default defineConfig(({ mode }) => ({
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  server: {
    port: 14505,
    strictPort: true,
    proxy: {
      '/server': {
        target: 'http://localhost:14504',
        rewrite: (path) => path.replace(/^\/server/, ''),
      },
    },
  },
  plugins: [
    theme,
    tailwindcss(),
    viteReact(),
    ...(mode === 'fake' ? [fakeEntry] : []),
  ],
}));
