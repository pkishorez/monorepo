import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: [
      '.just-in-case.kishore.computer',
      '.ts.net',
      '.trycloudflare.com',
    ],
  },
  plugins: [
    app({
      name: 'Just in Case',
      platform: cloudflare(),
      app: 'src/start',
      pwa: {
        manifest: { theme_color: '#ffffff', background_color: '#ffffff' },
      },
    }),
  ],
});
