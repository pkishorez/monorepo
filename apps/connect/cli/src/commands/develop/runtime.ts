import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { builtinModules, findPackageJSON } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Effect } from 'effect';
import { build } from 'vite/pack';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { packFolder } from '../../services/releases/real/index.js';

const ENTRY = 'ke-connect-runtime.ts';

const BIN = 'ke-connect';

const RESOLVED_AT_RUN = ['tailwindcss'];

const BUILTIN = new Set(builtinModules);

const packageNameOf = (id: string) =>
  id
    .split('/')
    .slice(0, id.startsWith('@') ? 2 : 1)
    .join('/');

const isPackage = (id: string) =>
  /^[^./\0]/.test(id) && !id.startsWith('node:') && !BUILTIN.has(id);

const versionOf = (name: string, from: string) => {
  const file = findPackageJSON(name, pathToFileURL(from));
  if (file === undefined) throw new Error(`${name} is not installed`);
  const found = JSON.parse(readFileSync(file, 'utf8')) as {
    readonly name: string;
    readonly version: string;
  };
  return found.name === name
    ? found.version
    : `npm:${found.name}@${found.version}`;
};

interface CliPackage {
  readonly version: string;
  readonly defaults: unknown;
  readonly engines?: unknown;
}

const bundle = async (root: string, out: string) => {
  const main = resolve(root, 'src', 'main.ts');
  const entry = resolve(root, 'src', ENTRY);
  const imported = new Map<string, string>();
  await build({
    config: false,
    cwd: root,
    entry: { [BIN]: ENTRY },
    outDir: join(out, 'dist'),
    clean: false,
    format: 'esm',
    platform: 'node',
    fixedExtension: false,
    minify: true,
    dts: false,
    publint: false,
    logLevel: 'warn',
    tsconfig: join(root, 'tsconfig.json'),
    outputOptions: { codeSplitting: false },
    inputOptions: {
      resolve: {
        conditionNames: ['@kestack/source', 'node', 'import', 'default'],
      },
    },
    deps: {
      alwaysBundle: [/^@kestack\/(?!devtools-kabuki)/],
      neverBundle: [/^(?!@kestack\/)[^./\0]/, /^@kestack\/devtools-kabuki/],
      onlyBundle: false,
    },
    plugins: [
      {
        name: 'ke-connect-runtime',
        resolveId: (id: string) => (id === ENTRY ? entry : null),
        load: (id: string) =>
          id === entry
            ? `import { main } from ${JSON.stringify(main)};\nmain();\n`
            : null,
        moduleParsed: (info: {
          readonly id: string;
          readonly importedIds: ReadonlyArray<string>;
          readonly dynamicallyImportedIds: ReadonlyArray<string>;
        }) => {
          for (const id of [
            ...info.importedIds,
            ...info.dynamicallyImportedIds,
          ])
            if (isPackage(id) && !id.startsWith('@kestack/'))
              imported.set(packageNameOf(id), info.id);
        },
      },
    ],
  });
  for (const name of RESOLVED_AT_RUN)
    imported.set(name, join(root, 'package.json'));
  return Object.fromEntries(
    [...imported]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, from]) => [name, versionOf(name, from)]),
  );
};

const lock = (out: string) =>
  Effect.try({
    try: () =>
      execFileSync(
        process.platform === 'win32' ? 'npm.cmd' : 'npm',
        [
          'install',
          '--package-lock-only',
          '--omit=dev',
          '--ignore-scripts',
          '--no-audit',
          '--no-fund',
        ],
        { cwd: out, stdio: 'pipe', shell: process.platform === 'win32' },
      ),
    catch: (cause) =>
      new Error("Could not pin the Runtime's dependencies", { cause }),
  });

export const buildRuntime = (root: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => mkdtempSync(join(tmpdir(), 'ke-connect-runtime-'))),
    (out) =>
      Effect.gen(function* () {
        const cli = JSON.parse(
          readFileSync(join(root, 'package.json'), 'utf8'),
        ) as CliPackage;
        const dependencies = yield* Effect.tryPromise({
          try: () => bundle(root, out),
          catch: (cause) =>
            new Error(`Could not build the Runtime in ${root}`, { cause }),
        });
        writeFileSync(
          join(out, 'package.json'),
          `${JSON.stringify(
            {
              name: 'ke-connect-runtime',
              version: cli.version,
              private: true,
              type: 'module',
              defaults: cli.defaults,
              bin: { [BIN]: `dist/${BIN}.js` },
              contracts: CLI_CONTRACTS,
              engines: cli.engines,
              dependencies,
            },
            null,
            2,
          )}\n`,
        );
        yield* lock(out);
        const bytes = yield* packFolder(out).pipe(
          Effect.mapError(
            (error) =>
              new Error(`Could not pack ${error.path}: ${error.message}`),
          ),
        );
        return {
          version: cli.version,
          bytes,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        };
      }),
    (out) => Effect.sync(() => rmSync(out, { recursive: true, force: true })),
  );
