import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Duration, Effect } from 'effect';
import type { Ran } from '../contract/index.js';

const LONGEST = Duration.minutes(10);

const LAST_LINES = 40;

const binOf = (folder: string, tool: string, bin: string) => {
  try {
    const manifest = createRequire(join(folder, 'package.json')).resolve(
      `${tool}/package.json`,
    );
    const bins = (
      JSON.parse(readFileSync(manifest, 'utf8')) as {
        readonly bin?: Readonly<Record<string, string>>;
      }
    ).bin;
    const found = bins?.[bin];
    return found === undefined ? null : join(dirname(manifest), found);
  } catch {
    return null;
  }
};

const lastLines = (text: string) =>
  text.trim().split('\n').slice(-LAST_LINES).join('\n');

export const runTool = (
  folder: string,
  tool: { readonly package: string; readonly bin: string },
  args: ReadonlyArray<string>,
) =>
  Effect.suspend(() => {
    const file = binOf(folder, tool.package, tool.bin);
    if (file === null)
      return Effect.succeed<Ran>({ _tag: 'Missing', tool: tool.package });
    return Effect.callback<Ran>((resume) => {
      execFile(
        process.execPath,
        [file, ...args],
        {
          cwd: folder,
          timeout: Duration.toMillis(LONGEST),
          maxBuffer: 64 * 1024 * 1024,
          env: { ...process.env, FORCE_COLOR: '0' },
        },
        (error, stdout, stderr) =>
          resume(
            Effect.succeed<Ran>(
              error === null
                ? { _tag: 'Passed' }
                : { _tag: 'Failed', output: lastLines(`${stdout}${stderr}`) },
            ),
          ),
      );
    });
  });
