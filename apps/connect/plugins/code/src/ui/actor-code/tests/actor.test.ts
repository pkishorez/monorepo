import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import type { UiComputer } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import {
  found,
  type Handle,
  handle,
  mount,
  run,
} from '@kestack/connect-plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeServerWith } from '../../../server/fake.ts';
import { CodeApi } from '../../../plugin.ts';
import { Code, CodeDevice, CodeReplica, CodeShape } from '../index.ts';

const code = {
  name: 'code',
  page: CodeShape,
  live: Code,
  replicas: [CodeReplica, CodeDevice],
};

const computer = (id: string, name: string): UiComputer => ({
  id,
  name,
  reachable: true,
  instances: [{ name: 'default', status: { _tag: 'Ready' }, reachable: true }],
});

const ADA = computer('ada', 'Ada-MacBook');

const rowsOf = <Row>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<Row> | null;
}): ReadonlyArray<Row> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

const SETTINGS = {
  model: 'default',
  effort: null,
  permission: 'auto',
} as const;

const open = Effect.gen(function* () {
  const protocol = yield* inTab(
    fakeServerWith({ linger: '1 millis' }) as unknown as AnyPluginServer,
    {
      database: `code-ui-test-${Math.random()}`,
      table: (source) => Memory.bind(source).layer,
    },
  ).pipe(Effect.orDie);
  const given = yield* Layer.build(protocol);
  const api = yield* RpcClient.make(CodeApi).pipe(Effect.provideContext(given));
  yield* api.Harnesses().pipe(
    Stream.filter((cards) =>
      cards.some(
        ({ harness, found }) => harness === 'claude' && found._tag === 'Ready',
      ),
    ),
    Stream.runHead,
  );
  yield* api.EnableHarness({ harness: 'claude' });
  const project = yield* api.OpenProject({ path: '~/code/app' });
  for (const [at, text] of ['Fix the login form', 'Add dark mode'].entries())
    yield* Stream.runDrain(
      api.StartSession({
        id: `S${at}`,
        project: project.value.id,
        where: { _tag: 'Here' },
        harness: 'claude',
        settings: SETTINGS,
        text,
        attachments: [],
      }),
    );
  const mounted = yield* mount(code, {
    computers: [ADA],
    protocol: () => protocol,
    layer: MemoryStore.make(),
  });
  mounted.go();
  const root = yield* handle(() => mounted.page());
  yield* root.until(({ data }) => data.instances.value?.computers.length === 1);
  return { ...mounted, root, project: project.value.id };
});

type Opened = Effect.Success<typeof open>;

const listOf = (mounted: Opened) =>
  handle(() => mounted.page()?.children.sessions);

const sessionAt = (mounted: Opened, id: string) =>
  found(() => {
    const session = mounted.page()?.children.Session?.children.session as
      | Handle
      | undefined;
    return session?.model.session === id ? session : null;
  });

const activeIds = (list: { readonly data: any }) =>
  rowsOf<{ id: string; settledAt: number | null }>(list.data.sessions.value)
    .filter((row) => row.settledAt === null)
    .map((row) => row.id)
    .toSorted();

describe('code', () => {
  it('opens the newest Session in place of its root, and leaves its other pages be', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        const newest = yield* sessionAt(mounted, 'S1');
        expect(newest.model.key).toBe('ada/default');
        mounted.go({ _tag: 'Settings' } as never);
        yield* found(() =>
          mounted.page()?.children.Settings === undefined ? null : true,
        );
        const list = yield* listOf(mounted);
        expect(list.props.atRoot).toBe(false);
        expect(mounted.page()?.children.Session).toBeUndefined();
      }),
    ));

  it(
    'lists every active Session, keeps Group by, settles one with Undo and reads the Settled ones on request',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const list = yield* listOf(mounted);
          yield* list.until((now) => activeIds(now).length === 2);

          list.send({ _tag: 'GroupPicked', groupBy: 'project' });
          yield* list.until(
            ({ data }) =>
              rowsOf<{ groupBy: string }>(data.prefs.value)[0]?.groupBy ===
              'project',
          );

          list.send({ _tag: 'SettleAsked', key: 'ada/default', session: 'S0' });
          const settling = yield* list.until(
            (now) => activeIds(now).join() === 'S1',
          );
          expect(settling.model.undo).toMatchObject({ session: 'S0' });
          list.send({ _tag: 'UndoAsked' });
          yield* list.until(
            (now) => activeIds(now).length === 2 && now.model.undo === null,
          );

          list.send({ _tag: 'SettleAsked', key: 'ada/default', session: 'S1' });
          yield* list.until((now) => activeIds(now).join() === 'S0');
          list.send({ _tag: 'TabPicked', tab: 'settled' });
          const settled = yield* list.until(
            ({ model }) => model.settled['ada/default']?._tag === 'Listed',
          );
          expect(
            settled.model.settled['ada/default'].rows.map(
              (row: { id: string }) => row.id,
            ),
          ).toEqual(['S1']);
          list.send({
            _tag: 'UnsettleAsked',
            key: 'ada/default',
            session: 'S1',
          });
          yield* list.until((now) => activeIds(now).length === 2);
        }),
      ),
    20_000,
  );

  it(
    'opens a folder through the picker and lands on its Project page, its harness cards there',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          mounted.root.send({ _tag: 'NewSessionAsked' });
          const picker = yield* handle(() => mounted.page()?.children.picker);
          yield* picker.until(
            ({ data }) => rowsOf(data.projects.value).length === 1,
          );
          picker.send({ _tag: 'BrowseAsked', key: 'ada/default' });
          const browser = yield* handle(
            () => mounted.page()?.children.picker?.children.browser[0],
          );
          const home = yield* browser.until(
            ({ model }) => model.listing !== null,
          );
          browser.send({
            _tag: 'FolderEntered',
            path: `${home.model.listing.path}/code`,
          });
          yield* browser.until(({ model }) =>
            model.listing?.folders.some(
              (folder: { name: string }) => folder.name === 'site',
            ),
          );
          browser.send({ _tag: 'CreateAsked', name: 'demo' });
          yield* browser.until(({ model }) =>
            String(model.listing?.path).endsWith('/code/demo'),
          );
          browser.send({ _tag: 'OpenAsked' });
          yield* found(() =>
            mounted.page()?.props.route.page?._tag === 'Project' ? true : null,
          );
          expect(mounted.page()?.children.picker).toBeUndefined();
          const page = yield* handle(
            () => mounted.page()?.children.Project?.children.project,
          );
          const shown = yield* page.until(
            ({ data }) => rowsOf(data.project.value).length === 1,
          );
          expect(
            rowsOf<{ name: string }>(shown.data.project.value)[0]?.name,
          ).toBe('demo');
          const ready = yield* page.until(({ model }) =>
            model.cards?.some(
              (card: { harness: string; enabled: boolean }) =>
                card.harness === 'claude' && card.enabled,
            ),
          );
          expect(ready.model.branches).toEqual({ _tag: 'NotGit' });
          expect(
            mounted.page()?.children.Project?.children.project?.children
              .harnesses,
          ).toBeUndefined();
        }),
      ),
    20_000,
  );

  it(
    'starts a Session from its Project page: the model picked and remembered, the main folder switched once confirmed, then the Session opened with its prompt kept',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          mounted.root.send({
            _tag: 'ProjectPicked',
            key: 'ada/default',
            project: mounted.project,
          });
          const page = yield* handle(
            () => mounted.page()?.children.Project?.children.project,
          );
          yield* page.until(
            ({ model }) =>
              model.branches?._tag === 'Git' && model.cards !== null,
          );
          const choice = {
            harness: 'claude',
            model: 'opus',
            effort: 'high',
            permission: 'ask',
          } as const;
          page.send({ _tag: 'ChoicePicked', choice });
          yield* page.until(
            ({ data }) => rowsOf(data.chosen.value).length === 2,
          );

          const list = yield* listOf(mounted);
          yield* list.until(
            (now) =>
              rowsOf<{ state: string }>(now.data.sessions.value).filter(
                ({ state }) => state === 'idle',
              ).length === 2,
          );
          page.send({ _tag: 'WhereOpened' });
          yield* page.until(
            ({ model }) => !model.reading && model.branches.idle.length === 2,
          );
          page.send({ _tag: 'BranchPicked', branch: 'fix/typo' });
          page.send({ _tag: 'SwitchPicked', switching: true });
          page.send({ _tag: 'SendAsked', text: 'Fix the typo' });
          const asking = yield* page.until(
            ({ model }) => model.sending?._tag === 'Confirming',
          );
          expect(asking.model.sending.sessions.toSorted()).toEqual([
            'S0',
            'S1',
          ]);
          page.send({ _tag: 'SwitchConfirmed' });

          const route = yield* found(() => {
            const at = mounted.page()?.props.route.page;
            return at?._tag === 'Session' ? at : null;
          });
          expect(route.sent).toMatch(/\S/);
          const started = yield* list.until((now) =>
            rowsOf<{ id: string }>(now.data.sessions.value).some(
              (row) => row.id === route.session,
            ),
          );
          expect(
            rowsOf<Record<string, unknown>>(started.data.sessions.value).find(
              (row) => row.id === route.session,
            ),
          ).toMatchObject({
            branch: 'fix/typo',
            model: 'opus',
            effort: 'high',
            permission: 'ask',
          });
        }),
      ),
    20_000,
  );

  it(
    'opens a Session at its end, sends a prompt pinned near the top, and follows what comes after it',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          mounted.go({
            _tag: 'Session',
            computer: 'ada',
            name: 'default',
            session: 'S0',
          } as never);
          const session = yield* sessionAt(mounted, 'S0');
          const opened = yield* session.until(
            ({ model, data }) =>
              model.window !== null &&
              rowsOf<{ state: string }>(data.session.value)[0]?.state ===
                'idle',
          );
          expect(opened.model.window.messages.length).toBeGreaterThan(0);
          session.send({ _tag: 'SendAsked', text: 'send' });
          const sent = yield* session.until(
            ({ model }) => model.pinned !== null && !model.sending,
          );
          const pinned = sent.model.pinned;
          const followed = yield* session.until(({ model }) =>
            model.window.messages.some(
              (message: { id: string }) => message.id === pinned,
            ),
          );
          expect(followed.model.window.newest).toMatch(/\S/);
          yield* session.until(
            ({ model }) => model.requests.length === 0 && model.cards !== null,
          );
        }),
      ),
    20_000,
  );
});
