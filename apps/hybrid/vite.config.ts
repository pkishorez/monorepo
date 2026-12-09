import { cloudflare } from '@kestack/kabuki/start/vite';
import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    // Accept the Host headers the portless proxy and its Tailscale share forward during dev.
    allowedHosts: ['.hybrid.kishore.computer', '.ts.net'],
  },
  plugins: [
    // Kabuki Start on Cloudflare, and a PWA whose worker also runs the two
    // background services' halves: Background Fetch and Background Sync.
    app({
      name: 'Hybrid',
      platform: cloudflare(),
      app: 'src/client/app',
      pwa: {
        // The worker runs under `pnpm dev` too: it is half of what this app shows.
        dev: true,
        plugins: [
          '@kestack/capability-background-download/worker',
          '@kestack/capability-background-sync/worker',
        ],
      },
    }),
  ],
});
