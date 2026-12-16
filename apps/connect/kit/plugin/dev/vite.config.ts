import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { devtools } from '@kestack/web-platform/app/vite';

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwindcss(), devtools('http://127.0.0.1:14400')],
  resolve: {
    conditions: ['@kestack/source', 'browser', 'import', 'default'],
  },
  server: { host: true, port: 5188 },
});
