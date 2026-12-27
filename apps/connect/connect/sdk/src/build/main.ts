import { buildApp } from './build.ts';

const USAGE = 'Usage: connect-app build';

const [command] = process.argv.slice(2);
if (command !== 'build') {
  console.error(USAGE);
  process.exit(1);
}

await buildApp(process.cwd()).then(
  ({ id, connect }) =>
    console.log(
      `Built ${id} for Connect ${connect}: dist/app.json, server.mjs, ui.mjs`,
    ),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
