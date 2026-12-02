import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite-plus';
import { customPack } from '../../dev/scripts/custom-pack.ts';

export default defineConfig(
  customPack(fileURLToPath(new URL('.', import.meta.url))),
);
