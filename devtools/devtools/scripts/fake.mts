import { fileURLToPath } from 'node:url';
import { createServer, defaultClientConditions } from 'vite-plus';

const port = 14700;

const vite = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
  server: { host: '127.0.0.1', port, strictPort: true },
  resolve: { conditions: ['@kestack/source', ...defaultClientConditions] },
});
await vite.listen();
console.log(`Monoverse on its fakes: http://127.0.0.1:${port}/fake.html`);
