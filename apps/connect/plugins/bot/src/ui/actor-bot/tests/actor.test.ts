import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect/plugin';
import type { UiComputer } from '@kestack/connect/plugin/ui';
import { inTab } from '@kestack/connect/plugin/tab';
import {
  found,
  type Handle,
  handle,
  mount,
  run,
} from '@kestack/connect/plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { Store } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeServer } from '../../../fake.ts';
import { WEB_ON, type WebTools } from '../../../plugin.ts';
import bot from '../../index.ts';

const computer = (id: string, name: string, reachable = true): UiComputer => ({
  id,
  name,
  reachable,
  instances: [{ name: 'default', status: { _tag: 'Ready' }, reachable }],
});

const ADA = computer('ada', 'Ada-MacBook');
const MINI = computer('mini', 'studio-mini');

const rowsOf = <Row>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<Row> | null;
}): ReadonlyArray<Row> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

const open = Effect.gen(function* () {
  const protocol = yield* inTab(fakeServer as unknown as AnyPluginServer, {
    database: 'bot-ui-test',
    table: (source) => Memory.make(source).layer,
  }).pipe(Effect.orDie);
  const store = MemoryStore.make();
  const mounted = yield* mount(bot, {
    computers: [ADA, MINI],
    protocol: () => protocol,
    layer: store,
  });
  mounted.go();
  const root = yield* handle(() => mounted.page());
  yield* root.until(({ data }) => data.instances.value?.computers.length === 2);
  return { ...mounted, root, store };
});

type Opened = Effect.Success<typeof open>;

const chatOf = (mounted: Opened) =>
  handle(() => mounted.page()?.children.Chat?.children.chat);

const startChat = (
  mounted: Opened,
  id: string,
  key: string,
  web: WebTools = WEB_ON,
) =>
  Effect.gen(function* () {
    const root = yield* handle(() => mounted.page());
    root.send({ _tag: 'NewChatOpened', id });
    const newChat = yield* handle(() => root.children.newChat[0]);
    newChat.send({ _tag: 'InstancePicked', key });
    yield* newChat.until(({ model }) => model.listed);
    newChat.send({ _tag: 'StartAsked', mcps: [], web });
    const chat: Handle = yield* chatOf(mounted);
    yield* chat.until(({ model }) => model.chat === id);
    return chat;
  });

describe('bot', () => {
  it(
    'starts a chat on the picked Instance at its own URL, sends, retools, renames and deletes it',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const chat = yield* startChat(mounted, 'chat-1', 'mini/default');
          expect(mounted.page()?.props.route.page).toEqual({
            _tag: 'Chat',
            computer: 'mini',
            name: 'default',
            chat: 'chat-1',
          });
          expect(mounted.page()?.children.newChat).toHaveLength(0);

          yield* chat.until(({ data }) => rowsOf(data.chat.value).length === 1);
          chat.send({ _tag: 'Sent', id: 'msg-1', text: '  hello  ' });
          chat.send({ _tag: 'Sent', id: 'msg-2', text: 'twice' });
          const answered = yield* chat.until(({ data }) =>
            rowsOf<{ role: string; state: string }>(data.messages.value).some(
              (row) => row.role === 'assistant' && row.state === 'done',
            ),
          );
          const said = rowsOf<{ id: string }>(answered.data.messages.value);
          expect(said.find((each) => each.id === 'msg-1')).toMatchObject({
            role: 'user',
            parts: [{ _tag: 'Text', text: 'hello' }],
          });
          expect(said.some((each) => each.id === 'msg-2')).toBe(false);
          const settled = yield* chat.until(
            ({ model }) => model.sending.length === 0,
          );
          expect(settled.model).toMatchObject({
            problem: null,
            delivered: 'msg-1',
          });

          mounted.go();
          yield* found(() =>
            mounted.page()?.children.Chat === undefined ? true : null,
          );
          const chats = yield* handle(() => mounted.page()?.children.chats);
          yield* chats.until(({ data }) =>
            rowsOf<{ id: string; key: string }>(data.chats.value).some(
              (row) => row.id === 'chat-1' && row.key === 'mini/default',
            ),
          );
          mounted.go({
            _tag: 'Chat',
            computer: 'mini',
            name: 'default',
            chat: 'chat-1',
          });
          const again = yield* chatOf(mounted);
          yield* again.until(
            ({ data }) => rowsOf(data.chat.value).length === 1,
          );

          again.send({ _tag: 'SheetOpened', sheet: 'tools' });
          again.send({
            _tag: 'ToolsPicked',
            mcps: [],
            web: { search: false, fetch: true },
          });
          yield* again.until(({ model }) => model.saving);
          const kept = yield* again.until(({ model }) => !model.saving);
          expect(kept.model).toMatchObject({ problem: null, sheet: 'none' });
          const retooled = yield* again.until(
            ({ data }) =>
              rowsOf<{ web: WebTools }>(data.chat.value)[0]?.web.search ===
              false,
          );
          expect(
            rowsOf<{ web: WebTools }>(retooled.data.chat.value)[0]?.web,
          ).toEqual({ search: false, fetch: true });

          again.send({ _tag: 'SheetOpened', sheet: 'rename' });
          again.send({ _tag: 'Renamed', title: '  Plans  ' });
          const renamed = yield* again.until(
            ({ model, data }) =>
              !model.saving &&
              rowsOf<{ title: string }>(data.chat.value)[0]?.title === 'Plans',
          );
          expect(renamed.model.sheet).toBe('none');

          again.send({ _tag: 'SheetOpened', sheet: 'delete' });
          again.send({ _tag: 'DeleteAsked' });
          yield* found(() =>
            mounted.page()?.props.route.page === undefined ? true : null,
          );
        }),
      ),
    20_000,
  );

  it(
    'keeps a chat readable but refuses every write while this device is offline',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const chat = yield* startChat(mounted, 'chat-2', 'ada/default');
          chat.send({ _tag: 'Sent', id: 'msg-1', text: 'hello' });
          yield* chat.until(
            ({ model, data }) =>
              model.sending.length === 0 &&
              rowsOf<{ role: string; state: string }>(data.messages.value).some(
                (row) => row.role === 'assistant' && row.state === 'done',
              ),
          );

          yield* mounted.setComputers([ADA, MINI], { online: false });
          const offline = yield* chat.until(
            ({ data }) => data.instances.value?.online === false,
          );
          const kept = rowsOf(offline.data.messages.value).length;
          expect(kept).toBeGreaterThan(1);

          chat.send({ _tag: 'Sent', id: 'msg-2', text: 'later' });
          chat.send({ _tag: 'SheetOpened', sheet: 'rename' });
          chat.send({ _tag: 'DeleteAsked' });
          chat.send({ _tag: 'Stopped' });
          expect(chat.model).toMatchObject({
            sending: [],
            sheet: 'none',
            saving: false,
            stopping: false,
          });
          expect(rowsOf(chat.data.messages.value)).toHaveLength(kept);
        }),
      ),
    20_000,
  );

  it(
    'starts a chat with the web tools picked, and shows a web search line when it may search',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const off = yield* startChat(mounted, 'chat-5', 'ada/default', {
            search: false,
            fetch: false,
          });
          const plain = yield* off.until(
            ({ data }) => rowsOf(data.chat.value).length === 1,
          );
          expect(
            rowsOf<{ web: WebTools }>(plain.data.chat.value)[0]?.web,
          ).toEqual({ search: false, fetch: false });
          mounted.go();
          yield* found(() =>
            mounted.page()?.children.Chat === undefined ? true : null,
          );
          const on = yield* startChat(mounted, 'chat-6', 'ada/default');
          on.send({ _tag: 'Sent', id: 'msg-1', text: 'Who won?' });
          const answered = yield* on.until(({ data }) =>
            rowsOf<{ role: string; state: string }>(data.messages.value).some(
              (row) => row.role === 'assistant' && row.state === 'done',
            ),
          );
          const reply = rowsOf<{ role: string; parts: ReadonlyArray<unknown> }>(
            answered.data.messages.value,
          ).find((row) => row.role === 'assistant');
          expect(reply?.parts[0]).toMatchObject({
            _tag: 'Tool',
            tool: 'WebSearch',
          });
        }),
      ),
    20_000,
  );

  it('refuses writes while the Computer is unreachable', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        const chat = yield* startChat(mounted, 'chat-3', 'ada/default');
        yield* mounted.setComputers([
          computer('ada', 'Ada-MacBook', false),
          MINI,
        ]);
        yield* chat.until(
          ({ data }) => data.instances.value?.computers[0]?.reachable === false,
        );
        chat.send({ _tag: 'Sent', id: 'msg-1', text: 'hello' });
        expect(chat.model.sending).toEqual([]);
      }),
    ));

  it(
    'drops an Instance’s saved chats only when a live list no longer has it',
    () =>
      run(
        Effect.gen(function* () {
          const mounted = yield* open;
          const store = yield* Effect.provide(Store, mounted.store);
          const chat = yield* startChat(mounted, 'chat-4', 'ada/default');
          yield* chat.until(({ data }) => rowsOf(data.chat.value).length === 1);
          const saved = () =>
            Effect.map(store.list, (all) =>
              all
                .filter(({ replica }) => replica === 'bot')
                .map(({ key }) => key),
            );
          expect(yield* saved()).toContain('ada/default');

          mounted.go();
          yield* found(() =>
            mounted.page()?.children.Chat === undefined ? true : null,
          );
          yield* mounted.setComputers([MINI], { live: false });
          expect(yield* saved()).toContain('ada/default');

          yield* mounted.setComputers([MINI], { live: true });
          const dropped = yield* mounted.root.until(({ model }) =>
            model.dropped.includes('ada/default'),
          );
          expect(dropped.model.dropped).toEqual(['ada/default']);
          expect(yield* saved()).not.toContain('ada/default');
        }),
      ),
    20_000,
  );

  it('marks the open chat in its list, and none on its placeholder page', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        const chats = yield* handle(() => mounted.page()?.children.chats);
        expect(chats.props.current).toBeNull();
        mounted.go({
          _tag: 'Chat',
          computer: 'ada',
          name: 'default',
          chat: 'c1',
        });
        yield* chats.until(
          ({ props }) =>
            props.current?.key === 'ada/default' && props.current.chat === 'c1',
        );
        mounted.go();
        yield* chats.until(({ props }) => props.current === null);
      }),
    ));

  it('opens a chat of an Instance no Computer runs read-only', () =>
    run(
      Effect.gen(function* () {
        const mounted = yield* open;
        mounted.go({
          _tag: 'Chat',
          computer: 'nowhere',
          name: 'x',
          chat: 'c',
        });
        const chat = yield* chatOf(mounted);
        yield* chat.until(({ data }) => data.instances.value !== null);
        chat.send({ _tag: 'Sent', id: 'msg-1', text: 'hello' });
        chat.send({ _tag: 'SheetOpened', sheet: 'rename' });
        expect(chat.model).toMatchObject({ sending: [], sheet: 'none' });
      }),
    ));
});
