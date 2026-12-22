import { Effect, Stream } from 'effect';
import { expect, it } from 'vitest';
import { inShop } from '../../../services/instances/tests/shop.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { WorkbenchTools } from '../contract/index.js';
import { handlers } from '../real/index.js';

type Name = keyof typeof WorkbenchTools.tools;

const call = (name: Name, params: Record<string, unknown> = {}) =>
  Effect.gen(function* () {
    const toolkit = yield* WorkbenchTools;
    const results = yield* toolkit.handle(name, params as never);
    const all = yield* Stream.runCollect(results);
    return all.at(-1)?.result;
  }).pipe(Effect.provide(handlers));

it('lists nothing until a project is added, then its worktrees', () =>
  inShop(({ main, other }) =>
    Effect.gen(function* () {
      yield* Effect.flatMap(Projects, ({ remove }) => remove('shop'));
      expect(yield* call('workbench_projects')).toMatch(/no project added/);
      yield* call('workbench_add_project', { folder: other });
      expect(yield* call('workbench_projects')).toBe(
        [
          `shop  ${main}`,
          `  main  ${main}`,
          `  fix/login  ${other}  `.trimEnd(),
        ].join('\n'),
      );
    }),
  ));

it('starts, reads and stops the apps of the worktree a folder is in', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const folder = `${main}/src/deep`;
      expect(yield* call('workbench_start', { folder, what: 'shop/api' })).toBe(
        'shop-api  Running  https://api.shop.main.shop.kishore.computer',
      );
      expect(yield* call('workbench_apps', { folder })).toBe(
        [
          'auth',
          '  ways: fake, google (the user must enter GOOGLE_KEY in DevTools first)',
          '  not running, and api needs it',
          '  never started',
          'shop/api  [uses auth]',
          '  shop-api  Running  https://api.shop.main.shop.kishore.computer',
          'shop/broken',
          '  never started',
          'shop/agent  [many Instances]',
          '  never started',
        ].join('\n'),
      );
      const log = { folder, instance: 'shop-api' };
      const first = yield* call('workbench_log', {
        ...log,
        after: '$ echo built\nbuilt\n'.length,
        wait_seconds: 5,
      });
      expect(first).toContain('$ echo "AUTH=');
      expect(first).not.toContain('built');
      expect(yield* call('workbench_stop', { folder, what: 'all' })).toBe(
        'stopped shop-api',
      );
      expect(
        yield* call('workbench_start', { folder, what: 'shop/broken' }),
      ).toBe(
        'shop-broken  Failed  The build failed, with code 2.\n$ echo no; exit 2\nno\nThe build failed, with code 2.',
      );
      expect(
        yield* call('workbench_delete', { folder, instance: 'shop-broken' }),
      ).toBe('deleted shop-broken and its data');
    }),
  ));

it('says what there is when asked for what is not', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const { message } = yield* Effect.flip(
        call('workbench_start', { folder: main, what: 'web' }),
      );
      expect(message).toContain('There are: all, shop, auth, shop/api');
    }),
  ));
