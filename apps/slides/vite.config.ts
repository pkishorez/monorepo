import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { deckServer } from './desktop/main/deck-server/index.ts';

export default defineConfig({
  plugins: [deckServer(import.meta.dirname), tailwindcss(), viteReact()],
  resolve: {
    conditions: ['@kestack/source'],
    dedupe: ['effect', 'react', 'react-dom'],
  },
  server: { host: '127.0.0.1' },
});
