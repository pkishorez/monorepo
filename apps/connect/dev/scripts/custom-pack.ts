import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin, UserConfig } from 'vite';
import { pluginPack } from './plugin-pack.ts';

const PAGE = 'ui.html';

const escapedFor = (file: string) =>
  file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const closing = (code: string, tag: string) =>
  code.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);

const onePage = (): Plugin => ({
  name: 'connect-custom-one-page',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find(
      (output) => output.type === 'asset' && output.fileName === PAGE,
    );
    if (page === undefined || page.type !== 'asset')
      return this.error(`The build has no ${PAGE}`);
    let html = String(page.source);
    for (const [name, output] of Object.entries(bundle)) {
      if (output.type === 'chunk') {
        html = html.replace(
          new RegExp(
            `<script[^>]*src="[^"]*${escapedFor(output.fileName)}"[^>]*></script>`,
          ),
          () =>
            `<script type="module">${closing(output.code, 'script')}</script>`,
        );
        delete bundle[name];
      } else if (output.fileName.endsWith('.css')) {
        html = html.replace(
          new RegExp(
            `<link[^>]*href="[^"]*${escapedFor(output.fileName)}"[^>]*>`,
          ),
          () => `<style>${closing(String(output.source), 'style')}</style>`,
        );
        delete bundle[name];
      }
    }
    page.source = html;
  },
});

export const customPack = (root: string): UserConfig & { pack: object } => ({
  root,
  base: './',
  publicDir: 'public',
  plugins: [react(), tailwindcss(), onePage()],
  resolve: { conditions: ['@kestack/source', 'browser', 'import', 'default'] },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: {
      input: PAGE,
      output: { codeSplitting: false },
    },
  },
  pack: pluginPack('plugin', root),
});
