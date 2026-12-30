import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import { devtools } from '@kestack/web-platform/app/vite';
import { themeScript } from '@kestack/web-platform/theme/script';

export default defineConfig({
  root: import.meta.dirname,
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  builder: {},
  server: { port: Number(process.env['PORT'] ?? 14509), strictPort: true },
  plugins: [
    {
      name: 'theme',
      transformIndexHtml: () => [
        {
          tag: 'script',
          children: themeScript({ defaultTheme: 'dark' }),
          injectTo: 'head',
        },
      ],
    },
    tailwindcss(),
    viteReact(),
    devtools('http://127.0.0.1:14400'),
  ],
});
