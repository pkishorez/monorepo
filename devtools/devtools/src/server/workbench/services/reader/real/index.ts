import { execFile } from 'node:child_process';
import { statSync } from 'node:fs';
import { dirname } from 'node:path';
import { Effect, Layer, Schema } from 'effect';
import { Definition } from '@kestack/workbench';
import { WorkbenchUnreadable } from '../../../rpc/workbench/contract/index.js';
import { Reader } from '../contract/index.js';

const PRINT_WHAT_IT_SAYS = [
  "const { fileURLToPath, pathToFileURL } = await import('node:url');",
  "const { registerHooks } = await import('node:module');",
  "const { statSync } = await import('node:fs');",
  'const files = [];',
  'registerHooks({ load: (url, context, next) => {',
  "  if (url.startsWith('file:')) {",
  '    const file = fileURLToPath(url);',
  '    const { mtimeMs, size } = statSync(file);',
  '    files.push({ file, mtimeMs, size });',
  '  }',
  '  return next(url, context);',
  '} });',
  'const { default: written } = await import(pathToFileURL(process.argv[1]).href).catch((error) => {',
  "  const lines = (error?.stack ?? String(error)).split('\\n');",
  "  process.stderr.write(lines.filter((line) => !line.includes('node:internal')).join('\\n'));",
  '  process.exit(1);',
  '});',
  'process.stdout.write(JSON.stringify({ definition: written, files }));',
].join('\n');

const Said = Schema.Struct({
  definition: Schema.Unknown,
  files: Schema.Array(
    Schema.Struct({
      file: Schema.String,
      mtimeMs: Schema.Number,
      size: Schema.Number,
    }),
  ),
});

const decodeSaid = Schema.decodeUnknownEffect(Schema.fromJsonString(Said));

const decodeDefinition = Schema.decodeUnknownEffect(Definition);

const isAsRead = ({ files }: Pick<typeof Said.Type, 'files'>) =>
  files.every(({ file, mtimeMs, size }) => {
    const now = statSync(file, { throwIfNoEntry: false });
    return now?.mtimeMs === mtimeMs && now.size === size;
  });

const envWithoutNodeOptions = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => name !== 'NODE_OPTIONS'),
  );

const said = (file: string, conditions: ReadonlyArray<string>) =>
  Effect.callback<string, WorkbenchUnreadable>((resume, signal) => {
    execFile(
      process.execPath,
      [
        ...conditions.map((condition) => `--conditions=${condition}`),
        '--input-type=module',
        '-e',
        PRINT_WHAT_IT_SAYS,
        file,
      ],
      {
        cwd: dirname(file),
        env: envWithoutNodeOptions(),
        signal,
        timeout: 30_000,
      },
      (error, out, err) =>
        resume(
          error === null
            ? Effect.succeed(out)
            : Effect.fail(
                new WorkbenchUnreadable({
                  file,
                  message: err.trim() || error.message,
                }),
              ),
        ),
    );
  }).pipe(
    Effect.flatMap(decodeSaid),
    Effect.flatMap(({ definition, files }) =>
      Effect.map(decodeDefinition(definition), (decoded) => ({
        definition: decoded,
        files,
      })),
    ),
    Effect.catchTag('SchemaError', ({ message }) =>
      Effect.fail(new WorkbenchUnreadable({ file, message })),
    ),
  );

export const readerLayer = ({
  conditions,
}: {
  readonly conditions: ReadonlyArray<string>;
}) =>
  Layer.sync(Reader)(() => {
    const readCache = new Map<
      string,
      Effect.Success<ReturnType<typeof said>>
    >();
    return {
      read: (file) =>
        Effect.gen(function* () {
          const known = readCache.get(file);
          if (known !== undefined && isAsRead(known)) return known.definition;
          const now = yield* said(file, conditions);
          readCache.set(file, now);
          return now.definition;
        }),
    };
  });
