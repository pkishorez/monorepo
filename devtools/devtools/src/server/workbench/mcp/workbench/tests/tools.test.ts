import { readFileSync } from 'node:fs';
import { Effect, Layer, Stream } from 'effect';
import { expect, it } from 'vitest';
import {
  KabukiSessionNotFound,
  KabukiSessions,
} from '@kestack/devtools-kabuki/devtools';
import type { KabukiSessionSummary } from '@kestack/devtools-kabuki/devtools';
import {
  VideoFailed,
  Videos,
} from '../../../services/videos/contract/index.js';
import type {
  VideoAsked,
  VideosCalls,
} from '../../../services/videos/contract/index.js';
import { inShop } from '../../../services/instances/tests/shop.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { WorkbenchTools } from '../contract/index.js';
import { handlers } from '../real/index.js';

const sessionsNow = (sessions: ReadonlyArray<KabukiSessionSummary>) =>
  Layer.succeed(KabukiSessions)({
    list: Effect.succeed(sessions),
    waitFor: (name: string) =>
      Effect.fail(new KabukiSessionNotFound({ name, available: [] })),
  } as never);

type Name = keyof typeof WorkbenchTools.tools;

const call = (
  name: Name,
  params: Record<string, unknown> = {},
  {
    evaluate = true,
    sessions = [],
    videos = () => new VideoFailed({ message: 'no video' }),
  }: {
    readonly evaluate?: boolean;
    readonly sessions?: ReadonlyArray<KabukiSessionSummary>;
    readonly videos?: VideosCalls['record'];
  } = {},
) =>
  Effect.gen(function* () {
    const toolkit = yield* WorkbenchTools;
    const results = yield* toolkit.handle(name, params as never);
    const all = yield* Stream.runCollect(results);
    return all.at(-1)?.result;
  }).pipe(
    Effect.provide(
      handlers({ evaluate }).pipe(
        Layer.provide(sessionsNow(sessions)),
        Layer.provide(Layer.succeed(Videos)({ record: videos })),
      ),
    ),
  );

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
          'shop/web',
          '  never started',
          'shop/broken',
          '  never started',
          'shop/pretend-bank  [only for tests]',
          '  never started',
          'tools/log',
          '  never started',
          'shop/agent  [many Instances]  [uses auth]',
          '  never started',
        ].join('\n'),
      );
      const log = { folder, instance: 'shop-api' };
      const first = yield* call('workbench_log', {
        ...log,
        after: '$ echo built$KABUKI_DEVTOOLS_URL\nbuilt\n'.length,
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

it('lists the other Kabuki Sessions in an Instance under it, each with its kind', () =>
  inShop(({ main: folder }) =>
    Effect.gen(function* () {
      yield* call('workbench_start', { folder, what: 'shop/agent' });
      const session = (
        name: string,
        given: Partial<KabukiSessionSummary> = {},
      ): KabukiSessionSummary => ({
        name,
        app: name.split('.')[0]!,
        kind: 'Program',
        isOnFakes: false,
        url: '',
        environment: 'computer',
        origin: null,
        connectedAt: 0,
        status: 'Connected',
        leftAt: null,
        ...given,
      });
      const listed = yield* call(
        'workbench_apps',
        { folder },
        {
          sessions: [
            session('agent.agent-1.shop.main.shop'),
            session('server.agent-1.shop.main.shop', {
              status: 'Reconnecting',
            }),
            session('agent.agent-2.shop.main.shop'),
          ],
        },
      );
      expect(listed).toContain(
        [
          '  shop-agent-1  Running',
          '    agent.agent-1.shop.main.shop  program  [Kabuki Session connected]',
          '    server.agent-1.shop.main.shop  program  [Kabuki Session reconnecting]',
        ].join('\n'),
      );
      expect(listed).not.toContain('agent-2');
    }),
  ));

it('says what there is when asked for what is not', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const { message } = yield* Effect.flip(
        call('workbench_start', { folder: main, what: 'admin' }),
      );
      expect(message).toContain('There are: all, shop, tools, auth, shop/api');
    }),
  ));

it('opens a browser on a web app, looks at it, uses it and closes it', () =>
  inShop(({ main: folder, playwright }) =>
    Effect.gen(function* () {
      const browser = 'browser-1.web.shop.main.shop';
      yield* call('workbench_start', { folder, what: 'shop/web' });
      expect(
        yield* call('workbench_browser_open', { folder, instance: 'shop-web' }),
      ).toContain(`${browser}  Chrome  Open  https://web`);
      yield* playwright.opened[0]!.moved;
      expect(yield* call('workbench_apps', { folder })).toContain(
        `    ${browser}  Chrome  Open  https://web/orders  [no Kabuki Session]`,
      );
      const kept = (asked: object) =>
        Effect.map(
          call('workbench_browser_screenshot', { browser, ...asked }),
          (file) => readFileSync(String(file), 'utf8'),
        );
      expect(yield* kept({})).toBe('desktop');
      expect(yield* kept({ phone: true })).toBe('phone');
      const asked = { browser, code: 'return 1' };
      expect(yield* call('workbench_browser_run', asked)).toBe('ran return 1');
      const said = '[page] https://web/orders\n[error] No stock';
      const end = said.length + 1;
      yield* playwright.opened[0]!.logged;
      expect(yield* call('workbench_browser_log', { browser })).toBe(
        `${said}\n\n[after: ${end}]`,
      );
      expect(
        yield* call('workbench_browser_log', { browser, after: end }),
      ).toBe(`(nothing new)\n\n[after: ${end}]`);
      const refused = yield* Effect.flip(
        call('workbench_browser_run', asked, { evaluate: false }),
      );
      expect(refused.message).toContain('--no-evaluate');
      yield* call('workbench_browser_close', { browser });
      const again = yield* Effect.flip(
        call('workbench_browser_close', { browser }),
      );
      expect(again.message).toBe(`There is no browser ${browser}.`);
      const gone = yield* Effect.flip(
        call('workbench_browser_screenshot', { browser }),
      );
      expect(gone.message).toBe(
        `There is no browser ${browser}. There are: none open.`,
      );
    }),
  ));

it('records a flow of an app that runs, and says why when it could not', () =>
  inShop(({ main }) =>
    Effect.gen(function* () {
      const asked: Array<VideoAsked> = [];
      const videos = (one: VideoAsked) => {
        asked.push(one);
        return one.flow === null
          ? new VideoFailed({ message: 'Give the id of one flow.' })
          : Effect.succeed({ file: one.file, seconds: 14.9, problem: null });
      };
      const video = (more: Record<string, unknown>) =>
        call(
          'workbench_record',
          { folder: main, instance: 'shop-web', size: 'phone', ...more },
          { videos },
        );
      const why = (more: Record<string, unknown>) =>
        Effect.map(
          Effect.flip(video(more)),
          (refused) => (refused as { message: string }).message,
        );

      expect(yield* why({ flow: 'buys' })).toMatch(/Start it first/);
      yield* call('workbench_start', { folder: main, what: 'shop/web' });
      expect(yield* why({})).toBe('Give the id of one flow.');
      const file = `${main}/.workbench/videos/shop-web-orders-buys-phone-sound.mp4`;
      expect(yield* video({ flow: 'orders/buys', sound: true })).toBe(
        `${file}\n15 s`,
      );
      expect(asked.at(-1)).toMatchObject({ hasSound: true, story: null, file });

      const long = Array.from({ length: 12 }, (_, at) => `a-long-step/${at}`);
      yield* video({ flow: 'x', story: long });
      yield* video({ flow: 'x', story: long, size: 'desktop' });
      yield* video({ flow: 'x', story: [...long, 'one-more'] });
      expect(new Set(asked.slice(-3).map((one) => one.file)).size).toBe(3);
    }),
  ));
