import { basename } from 'node:path';
import mdx from '@mdx-js/rollup';
import { cloudflare } from '@kestack/kabuki/start/vite';
import rehypeShiki from '@shikijs/rehype';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';
import remarkGfm from 'remark-gfm';
import { remarkDocs } from './mdx/remark-docs.ts';

export default defineConfig({
  server: {
    allowedHosts: ['.docs.kishore.computer', '.ts.net'],
  },
  plugins: [
    {
      enforce: 'pre',
      ...mdx({
        remarkPlugins: [remarkGfm, remarkDocs],
        rehypePlugins: [
          [
            rehypeShiki,
            {
              themes: { light: 'github-light', dark: 'github-dark' },
              defaultColor: 'light',
              langs: ['sh', 'ts', 'tsx'],
              parseMetaString: (meta: string) => {
                const file = meta.match(/file=(\S+)/)?.[1];
                return file
                  ? {
                      'data-file': basename(file),
                      'data-path': file.replace(/^\.\//, ''),
                    }
                  : {};
              },
            },
          ],
        ],
      }),
    },
    app({
      name: 'ke stack',
      platform: cloudflare(),
      app: 'src/client/app',
      loaders: 'src/server/loaders.server',
      react: { include: /\.(mdx|tsx|ts)$/ },
    }),
  ],
});
