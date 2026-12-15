import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Console, Effect } from 'effect';
import {
  PACKAGE_FILE,
  TABLES_FILE,
  tableBreaks,
} from '@kestack/connect-plugin-contract/package';
import { computerFolders } from '../../folders/index.js';
import { Build, type Ran } from '../../services/build/contract/index.js';
import { Releases } from '../../services/releases/contract/index.js';
import type { Wiring } from '../shared.js';

const BUILT = join('dist', 'package');

const GITHUB = /github\.com[/:]([^/\s]+)\/([^/\s#]+?)(?:\.git)?(?:[/#].*)?$/;

interface Earlier {
  readonly tables: string;
  readonly against: string;
}

const line = (step: string, said: string) => `${step.padEnd(7)}${said}`;

const read = (file: string) =>
  existsSync(file) ? readFileSync(file, 'utf8') : null;

const repoOf = (root: string) => {
  const text = read(join(root, 'package.json'));
  if (text === null) return null;
  const { repository } = JSON.parse(text) as {
    readonly repository?: string | { readonly url?: string };
  };
  const url =
    typeof repository === 'string' ? repository : (repository?.url ?? '');
  const found = GITHUB.exec(url);
  return found === null ? null : { owner: found[1]!, repo: found[2]! };
};

const lastBuild = (root: string): Earlier | null => {
  const tables = read(join(root, BUILT, TABLES_FILE));
  return tables === null ? null : { tables, against: 'the last build' };
};

const newestRelease = (wiring: Wiring, root: string, plugin: string) =>
  Effect.gen(function* () {
    const repo = repoOf(root);
    if (repo === null) return null;
    const release = yield* Effect.flatMap(Releases, (releases) =>
      releases.newest(plugin, { _tag: 'GitHub', ...repo, plugin }),
    ).pipe(
      Effect.provide(
        wiring.releases(
          join(computerFolders(wiring.defaults.name).cache, 'packages'),
        ),
      ),
      Effect.orElseSucceed(() => null),
    );
    return release === null || release.tables === null
      ? null
      : ({
          tables: release.tables,
          against: `${plugin}@${release.version}`,
        } satisfies Earlier);
  });

const said = (step: string, ran: Ran) => {
  switch (ran._tag) {
    case 'Passed':
      return { ok: true, lines: [line(step, 'ok')] };
    case 'Missing':
      return {
        ok: true,
        lines: [line(step, `skipped: ${ran.tool} is not installed here`)],
      };
    case 'Failed':
      return { ok: false, lines: [line(step, 'failed'), ran.output] };
  }
};

export const check = (wiring: Wiring) => (folder: string) =>
  Effect.gen(function* () {
    const root = resolve(folder);
    const build = yield* Build;
    let ok = true;
    const tell = (told: {
      readonly ok: boolean;
      readonly lines: ReadonlyArray<string>;
    }) =>
      Effect.andThen(
        Effect.sync(() => {
          ok = ok && told.ok;
        }),
        Console.log(told.lines.join('\n')),
      );
    yield* tell(said('types', yield* build.typecheck(root)));
    yield* tell(said('tests', yield* build.test(root)));
    const earlier = lastBuild(root);
    const built = yield* build.build(root).pipe(
      Effect.tapError((error) =>
        Console.log([line('build', 'failed'), error.message].join('\n')),
      ),
      Effect.mapError(() => new Error(`${root} did not pass its check`)),
    );
    yield* Console.log(
      line('build', `ok: ${built.name} from ${built.entries.join(' and ')}`),
    );
    const against = earlier ?? (yield* newestRelease(wiring, root, built.name));
    if (against === null)
      yield* Console.log(
        line('tables', 'skipped: no earlier build or Release to compare'),
      );
    else {
      const breaks = yield* tableBreaks([against.tables], built.tables).pipe(
        Effect.orElseSucceed(() => [`${TABLES_FILE} cannot be read`]),
      );
      yield* tell({
        ok: breaks.length === 0,
        lines:
          breaks.length === 0
            ? [line('tables', `ok against ${against.against}`)]
            : [
                line('tables', `would break the data of ${against.against}:`),
                ...breaks.map((each) => `  ${each}`),
              ],
      });
    }
    if (!ok)
      return yield* Effect.fail(new Error(`${root} did not pass its check`));
    yield* Console.log(
      `${built.name} is ready: ${join(root, BUILT, PACKAGE_FILE)}`,
    );
  }).pipe(Effect.provide(wiring.build));
