import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { Definition } from '@kestack/workbench';
import { buildsLayer } from '../../builds/real/index.js';
import { makeShop } from '../../instances/tests/shop.js';
import { processesLayer } from '../../processes/real/index.js';
import { Projects } from '../../projects/contract/index.js';
import { projectsLayer } from '../../projects/real/index.js';
import { Reader } from '../../reader/contract/index.js';
import { worktreesLayer } from '../../worktrees/real/index.js';
import { FlowSites } from '../contract/index.js';
import { flowSitesLayer } from '../real/index.js';

const BUILD = `built() { out=$(echo "$2" | cut -d= -f2); mkdir -p "$out" && cp code "$out/index.html" && echo "$1" > "$out/base" && echo one >> ../builds; }; test ! -e broken || { echo no flour; exit 3; }; built`;

const definition = Definition.make({
  apps: {
    'shop/web': {
      name: 'web',
      group: 'shop',
      instances: 'one-per-worktree',
      ways: [
        {
          name: 'fake',
          folder: '.',
          build: BUILD,
          run: { _tag: 'StaticSite', files: 'dist', routes: {} },
          env: {},
        },
      ],
    },
    api: {
      name: 'api',
      group: null,
      instances: 'one-per-worktree',
      ways: [
        {
          name: 'default',
          folder: '.',
          run: { _tag: 'Command', command: 'true', serves: true },
          env: {},
        },
      ],
    },
  },
});

const inShop = (
  play: (
    shop: ReturnType<typeof makeShop>,
  ) => Effect.Effect<void, unknown, FlowSites | Projects>,
) => {
  const shop = makeShop();
  for (const folder of [shop.main, shop.other])
    writeFileSync(join(folder, 'code'), 'first');
  return Effect.runPromise(
    Effect.gen(function* () {
      yield* Effect.flatMap(Projects, (projects) => projects.add(shop.main));
      yield* play(shop);
    }).pipe(
      Effect.provide(
        flowSitesLayer({ path: '/flows' }).pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              buildsLayer,
              processesLayer,
              projectsLayer({ dataFolder: shop.dataFolder }),
              Layer.succeed(Reader)({
                read: () => Effect.succeed(definition),
              }),
            ).pipe(Layer.provide(worktreesLayer)),
          ),
        ),
      ),
    ),
  );
};

const build = (folder: string, app = 'shop/web') =>
  Effect.gen(function* () {
    const at = yield* Effect.flatMap(Projects, (projects) =>
      projects.worktreeHolding(folder),
    );
    return yield* Effect.flatMap(FlowSites, (sites) =>
      sites.build({ at, app }),
    );
  });

it('builds an app again only when its code changed, at the same address, and forgets how its flows went', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const sites = yield* FlowSites;
      const first = yield* build(main);
      expect(first.path).toBe('/flows/shop/main/shop-web/');
      expect(readFileSync(join(first.files, 'base'), 'utf8')).toBe(
        `--base=${first.path}\n`,
      );
      yield* sites.flag(first, ['buys']);
      yield* sites.keepTested(first, { buys: null });
      yield* sites.keepTested(first, { pays: 'no money' });
      const again = yield* build(main);
      expect(again.builtAt).toBe(first.builtAt);
      expect(yield* sites.noted(again)).toMatchObject({
        flagged: { flows: ['buys'] },
        tested: { buys: null, pays: 'no money' },
      });

      writeFileSync(join(main, 'code'), 'second');
      const changed = yield* build(main);
      expect(changed.path).toBe(first.path);
      expect(readFileSync(join(changed.files, 'index.html'), 'utf8')).toBe(
        'second',
      );
      expect(yield* sites.noted(changed)).toMatchObject({
        flagged: { flows: ['buys'] },
        tested: {},
      });
    }),
  ));

it('keeps what was built when the next build fails, and says why it failed', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const first = yield* build(main);
      writeFileSync(join(main, 'broken'), '');
      const refused = yield* Effect.flip(build(main));
      expect(String((refused as Error).message)).toContain('no flour');
      expect(existsSync(join(first.files, 'index.html'))).toBe(true);
    }),
  ));

it('lists the builds of every worktree side by side', () =>
  inShop(({ main, other }) =>
    Effect.gen(function* () {
      yield* Effect.all([build(main), build(other)], {
        concurrency: 'unbounded',
      });
      const all = yield* Effect.flatMap(FlowSites, ({ list }) => list);
      expect(all.map(({ path }) => path)).toEqual([
        '/flows/shop/main/shop-web/',
        '/flows/shop/fix-login/shop-web/',
      ]);
    }),
  ));

it('never shows a build that came along when a worktree was copied', () =>
  inShop(({ main, other }) =>
    Effect.gen(function* () {
      const built = yield* build(main);
      cpSync(join(main, '.workbench'), join(other, '.workbench'), {
        recursive: true,
      });
      const all = yield* Effect.flatMap(FlowSites, ({ list }) => list);
      expect(all.map(({ folder }) => folder)).toEqual([built.folder]);
    }),
  ));

it('says which apps have flows when asked for one that has none', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const refused = yield* Effect.flip(build(main, 'api'));
      expect(String((refused as Error).message)).toContain('shop/web');
    }),
  ));
