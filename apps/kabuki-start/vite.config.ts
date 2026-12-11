import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: ['.kabuki-start.kishore.computer', '.ts.net'],
  },
  plugins: [
    app({
      name: 'Kabuki Start',
      platform: cloudflare(),
      app: 'src/client/app',
      loaders: 'src/server/loaders.server',
    }),
  ],
});
