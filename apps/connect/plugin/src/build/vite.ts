import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { UserConfig } from 'vite';

export const BROWSER_CONDITIONS = [
  '@kestack/source',
  'browser',
  'import',
  'default',
];

export const pluginVite = (): UserConfig => ({
  plugins: [react(), tailwindcss()],
  resolve: { conditions: BROWSER_CONDITIONS },
});
