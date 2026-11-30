import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite-plus';
import { pluginPack } from '../../scripts/plugin-pack.ts';

export default defineConfig({
  pack: pluginPack('bot', fileURLToPath(new URL('.', import.meta.url))),
});
