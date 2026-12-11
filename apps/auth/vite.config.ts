import { pages } from '@kestack/auth-toolkit/worker/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { allowedHosts: ['auth.kishore.computer'], cors: false },
  plugins: pages(),
});
