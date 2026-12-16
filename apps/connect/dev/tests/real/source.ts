import { fileURLToPath } from 'node:url';

const TSCONFIG = fileURLToPath(
  new URL('../../../../../tsconfig.json', import.meta.url),
);

export const fromSource = (
  script: string,
  args: ReadonlyArray<string>,
  env: Record<string, string> = {},
) =>
  [
    process.execPath,
    ['--conditions=@kestack/source', '--import=tsx', script, ...args],
    { env: { ...process.env, TSX_TSCONFIG_PATH: TSCONFIG, ...env } },
  ] as const;
