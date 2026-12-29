import { copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { pwa } from '@kestack/kabuki/pwa/vite';
import { devtools, writeManifest } from '@kestack/web-platform/app/vite';
import { themeScript } from '@kestack/web-platform/theme/script';
import { drawnCover, markReload } from './src/cover.tsx';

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

const NAME = 'Connect';

const ROOT = '<div id="root">';

const STAGE = process.env['STAGE'] ?? 'prod';

const look = STAGE === 'prod' ? 'production' : 'staging';

const staging: Plugin = {
  name: 'connect-staging',
  transformIndexHtml: (html) =>
    look === 'staging' ? html.replace('<html ', '<html data-staging ') : html,
};

const shell: Plugin = {
  name: 'connect-shell',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' } },
    {
      tag: 'link',
      attrs: { rel: 'icon', type: 'image/png', href: '/icon-192.png' },
    },
    {
      tag: 'link',
      attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    },
    {
      tag: 'meta',
      attrs: { name: 'apple-mobile-web-app-title', content: NAME },
    },
  ],
  writeBundle: ({ dir = 'dist' }) =>
    copyFile(join(dir, 'index.html'), join(dir, '_shell.html')),
};

const cover: Plugin = {
  name: 'connect-cover',
  apply: 'build',
  transformIndexHtml: (html) => ({
    html: html.replace(ROOT, `${ROOT}${drawnCover()}`),
    tags: [{ tag: 'script', children: markReload, injectTo: 'head' }],
  }),
};

const offline = [
  shell,
  pwa(
    {
      name: NAME,
      manifest: { description: 'Your Computers and the Apps on them' },
      neverCache: ['/cloud/', '/rpc/', '/releases/'],
    },
    { written: writeManifest },
  ),
];

export default defineConfig({
  publicDir: `icons/${look}`,
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  builder: {},
  server: {
    port: Number(process.env['PORT'] ?? 14503),
    strictPort: true,
    allowedHosts: ['.kishore.computer', '.trycloudflare.com'],
  },
  plugins: [
    theme,
    staging,
    cover,
    tailwindcss(),
    viteReact(),
    devtools('http://127.0.0.1:14400'),
    offline,
  ],
});
