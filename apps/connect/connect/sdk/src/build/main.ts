import { buildApp } from './build.ts';

const USAGE = 'Usage: connect-app build';

const [command, ...rest] = process.argv.slice(2);
const conditions = rest
  .filter((one) => one.startsWith('--conditions='))
  .map((one) => one.slice('--conditions='.length));
if (command !== 'build') {
  console.error(USAGE);
  process.exit(1);
}

await buildApp(process.cwd(), conditions).then(
  ({ id, connect }) =>
    console.log(
      `Built ${id} for Connect ${connect}: dist/app.json, server.mjs, ui.mjs`,
    ),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
