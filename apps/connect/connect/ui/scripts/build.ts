import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { build, defaultClientConditions } from 'vite';

const root = join(import.meta.dirname, '..');

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  resolve: {
    dedupe: ['effect', 'react', 'react-dom'],
    conditions: ['@kestack/source', ...defaultClientConditions],
  },
  plugins: [tailwindcss(), viteReact()],
  build: {
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    rolldownOptions: {
      input: join(root, 'src/connect-ui.tsx'),
      preserveEntrySignatures: 'strict',
      output: {
        format: 'es',
        entryFileNames: 'connect-ui.mjs',
        codeSplitting: false,
      },
    },
  },
});
