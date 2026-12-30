import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createBuilder,
  defaultClientConditions,
  defaultServerConditions,
} from 'vite';
import { pages } from '../src/worker/vite.ts';
import { embedPages } from './embed-pages.mts';

const root = fileURLToPath(new URL('..', import.meta.url));
const made = mkdtempSync(join(tmpdir(), 'auth-pages-'));
const client = join(made, 'client');

const builder = await createBuilder({
  root,
  configFile: false,
  logLevel: 'warn',
  build: { outDir: client, emptyOutDir: true },
  plugins: [
    pages(),
    {
      name: '@kestack/auth-toolkit:build-from-source',
      enforce: 'post',
      configEnvironment: (name, options) => ({
        resolve: {
          conditions: [
            '@kestack/source',
            ...(options.resolve?.conditions === undefined
              ? name === 'client'
                ? defaultClientConditions
                : defaultServerConditions
              : []),
          ],
        },
      }),
    },
  ],
});
await builder.buildApp();

const buildIdIn = (script: string) => /buildId:`(\w+)`/.exec(script)?.[1];
const worker = join(root, 'dist/worker');
const target = join(worker, 'assets.js');
const script = embedPages(client);
const buildId = buildIdIn(script);
if (buildId === undefined) throw new Error('The pages have no build id.');
if (
  !existsSync(target) ||
  buildIdIn(readFileSync(target, 'utf8')) !== buildId
) {
  const whole = `${target}.${process.pid}`;
  mkdirSync(worker, { recursive: true });
  writeFileSync(whole, script);
  renameSync(whole, target);
}
rmSync(made, { recursive: true, force: true });
