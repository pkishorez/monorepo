import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: ['.hybrid.kishore.computer', '.ts.net'],
  },
  plugins: [
    app({
      name: 'Hybrid',
      platform: cloudflare(),
      app: 'src/client/app',
      pwa: { dev: true },
    }),
  ],
});
