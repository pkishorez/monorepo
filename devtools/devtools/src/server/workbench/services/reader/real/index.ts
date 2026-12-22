import { execFile } from 'node:child_process';
import { dirname } from 'node:path';
import { Effect, Layer, Schema } from 'effect';
import { Definition } from '@kestack/workbench';
import { WorkbenchUnreadable } from '../../../rpc/workbench/contract/index.js';
import { Reader } from '../contract/index.js';

const PRINT_DEFAULT_EXPORT = [
  "const { pathToFileURL } = await import('node:url');",
  'const { default: written } = await import(pathToFileURL(process.argv[1]).href).catch((error) => {',
  "  const lines = (error?.stack ?? String(error)).split('\\n');",
  "  process.stderr.write(lines.filter((line) => !line.includes('node:internal')).join('\\n'));",
  '  process.exit(1);',
  '});',
  'process.stdout.write(JSON.stringify(written));',
].join('\n');

const decodeDefinition = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Definition),
);

const envWithoutNodeOptions = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => name !== 'NODE_OPTIONS'),
  );

export const readerLayer = ({
  conditions,
}: {
  readonly conditions: ReadonlyArray<string>;
}) =>
  Layer.succeed(Reader)({
    read: (file) =>
      Effect.callback<string, WorkbenchUnreadable>((resume, signal) => {
        execFile(
          process.execPath,
          [
            ...conditions.map((condition) => `--conditions=${condition}`),
            '--input-type=module',
            '-e',
            PRINT_DEFAULT_EXPORT,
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
        Effect.flatMap((out) =>
          decodeDefinition(out).pipe(
            Effect.mapError(
              (issue) =>
                new WorkbenchUnreadable({ file, message: issue.message }),
            ),
          ),
        ),
      ),
  });
