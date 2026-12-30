import { app } from '@kestack/web-platform/app/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: ['.docs.kishore.computer', '.ts.net'],
  },
  plugins: [
    app({
      name: 'kestack',
      site: 'https://docs.kishore.app',
      pwa: false,
    }),
  ],
});
