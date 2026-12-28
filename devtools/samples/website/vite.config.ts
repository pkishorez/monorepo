import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { devtools } from '@kestack/web-platform/app/vite';
import { themeScript } from '@kestack/web-platform/theme/script';

const theme: Plugin = {
  name: 'samples-theme',
  transformIndexHtml: () => [
    {
      tag: 'script',
      children: themeScript({ defaultTheme: 'dark' }),
      injectTo: 'head',
    },
  ],
};

export default defineConfig({
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  plugins: [
    theme,
    tailwindcss(),
    viteReact(),
    devtools('http://127.0.0.1:14400'),
  ],
});
