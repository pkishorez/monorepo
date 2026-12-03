import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import { inTab } from '@kestack/connect-plugin/tab';
import { run } from '@kestack/connect-plugin/testing';
import {
  HostProvider,
  type HostWires,
  type PluginInstances,
  PluginLinks,
  SandboxApi,
  type SandboxState,
  type UiComputer,
} from '@kestack/connect-plugin/ui';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import type { Message } from '@kestack/connect-plugin-bot/api';
import { fakeServer } from '../../../server/fake.ts';
import botPage from '../../page.tsx';
import { toolLineOf } from '../chat/actor-chat/logic/shared/index.ts';
import { Thread } from '../chat/actor-chat/view/thread.tsx';
import { ToolsPicker } from '../view/shared/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(Element.prototype, { getAnimations: () => [] });
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const MCP = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  plugin: 'todos',
  instance: 'work',
  about: 'A short list of to-dos.',
  available: true,
  why: null,
};

type PickerProps = ComponentProps<typeof ToolsPicker>;

const picker = (over: Partial<PickerProps> = {}) => {
  const onSubmit = vi.fn<PickerProps['onSubmit']>();
  act(() =>
    root.render(
      <ToolsPicker
        mcps={[MCP]}
        listed
        unlisted={null}
        picked={[]}
        web={{ search: true, fetch: true }}
        busy={false}
        ready
        submit="Save tools"
        onSubmit={onSubmit}
        {...over}
      />,
    ),
  );
  return onSubmit;
};

const checkbox = (name: string) => {
  const found = [...host.querySelectorAll('label')].find((label) =>
    label.textContent?.includes(name),
  );
  return found?.querySelector<HTMLElement>('[role="checkbox"]') ?? null;
};

const legends = () =>
  [...host.querySelectorAll('legend')].map((legend) => legend.textContent);

const submit = () =>
  act(() =>
    host
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  );

describe('the tools picker', () => {
  it('puts the Web group first, then each Plugin’s MCPs', () => {
    picker();
    expect(legends()).toEqual(['Web', 'Todos']);
    expect(host.textContent).toContain(
      'Claude looks things up with a web search.',
    );
    expect(host.textContent).toContain(
      'Claude opens a link and reads the page.',
    );
  });

  it('checks the web tools the chat has', () => {
    picker({ web: { search: true, fetch: false } });
    expect(checkbox('Search the web')?.getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(checkbox('Read web pages')?.getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('hands back the web tools and the MCPs as checked', () => {
    const onSubmit = picker();
    act(() => checkbox('Read web pages')!.click());
    act(() => checkbox('Ada-MacBook')!.click());
    submit();
    expect(onSubmit).toHaveBeenCalledWith({
      mcps: [{ computer: 'ada', plugin: 'todos', instance: 'work' }],
      web: { search: true, fetch: false },
    });
  });

  it('turns every web tool off when none is checked', () => {
    const onSubmit = picker({ web: { search: false, fetch: false } });
    submit();
    expect(onSubmit).toHaveBeenCalledWith({
      mcps: [],
      web: { search: false, fetch: false },
    });
  });

  it('holds the web switches still while it saves', () => {
    picker({ busy: true });
    expect(checkbox('Search the web')?.hasAttribute('data-disabled')).toBe(
      true,
    );
  });
});

describe('a reply in the thread', () => {
  it('shows a web search as a sentence, and the answer as markdown', () => {
    const message: Message = {
      id: 'r1',
      chat: 'one',
      role: 'assistant',
      state: 'done',
      createdAt: 1,
      parts: [
        {
          _tag: 'Tool',
          id: 's1',
          computer: '',
          plugin: '',
          instance: '',
          tool: 'WebSearch',
          input: '{"query":"Who won?"}',
          output: 'results',
          failed: false,
        },
        { _tag: 'Text', text: 'It was **Ada**.' },
      ],
    };
    act(() =>
      root.render(
        <Thread
          messages={[message]}
          loading={false}
          computerName="Ada-MacBook"
          sent={null}
          lineOf={toolLineOf}
          placeOf={() => null}
        />,
      ),
    );
    const tools = host.querySelector('[aria-label="Tools Claude used"]');
    expect(tools?.textContent).toBe('Searched the web for “Who won?”');
    expect(host.querySelector('details')).toBeNull();
    expect(host.querySelector('strong')?.textContent).toBe('Ada');
  });

  const search = (id: string, over: object = {}) => ({
    _tag: 'Tool' as const,
    id,
    computer: '',
    plugin: '',
    instance: '',
    tool: 'WebSearch',
    input: JSON.stringify({ query: `query ${id}` }),
    output: 'results',
    failed: false,
    ...over,
  });

  const reply = (parts: Message['parts']) =>
    act(() =>
      root.render(
        <Thread
          messages={[
            {
              id: 'r1',
              chat: 'one',
              role: 'assistant',
              state: 'done',
              createdAt: 1,
              parts,
            },
          ]}
          loading={false}
          computerName="Ada-MacBook"
          sent={null}
          lineOf={toolLineOf}
          placeOf={(tool) =>
            tool.computer === '' ? null : 'Ada-MacBook / work'
          }
        />,
      ),
    );

  it('folds a run of tools into one line, and opens to each of them', () => {
    reply([
      search('1'),
      search('2'),
      search('3', { failed: true }),
      {
        _tag: 'Tool',
        id: 'm',
        computer: 'ada',
        plugin: 'todos',
        instance: 'work',
        tool: 'list_todos',
        input: '{}',
        output: '[]',
        failed: false,
      },
      { _tag: 'Text', text: 'Done.' },
    ]);
    const tools = host.querySelector('details')!;
    expect(tools.open).toBe(false);
    expect(tools.querySelector('summary')?.textContent).toBe(
      'Searched the web 3 times and used 1 tool· 1 failed',
    );
    const lines = [...tools.querySelectorAll('li')].map(
      (line) => line.textContent,
    );
    expect(lines).toEqual([
      'Searched the web for “query 1”',
      'Searched the web for “query 2”',
      'Couldn’t search the web for “query 3”',
      'todos · list_todosAda-MacBook / work',
    ]);
  });

  it('says which tool runs while one does', () => {
    reply([search('1'), search('2', { output: null })]);
    const summary = host.querySelector('summary')!;
    expect(summary.textContent).toBe('Searching the web for “query 2”');
    expect(summary.querySelector('[aria-label="Running"]')).not.toBeNull();
  });

  it('draws a list a label line runs into as a list, its links opening a new tab', () => {
    reply([
      {
        _tag: 'Text',
        text: '**Verifiability**\n2. [Verifiers](https://example.com/v) first\n3. Specs',
      },
    ]);
    const label = host.querySelector('p[data-label]');
    expect(label?.textContent).toBe('Verifiability');
    const list = host.querySelector('.prose ol');
    expect(list?.getAttribute('start')).toBe('2');
    expect(list?.querySelectorAll('li')).toHaveLength(2);
    const link = host.querySelector('a')!;
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });
});

const computer = (id: string, name: string): UiComputer => ({
  id,
  name,
  reachable: true,
  instances: [{ name: 'default', status: { _tag: 'Ready' }, reachable: true }],
});

const listed = (computers: ReadonlyArray<UiComputer>): PluginInstances => ({
  online: true,
  live: true,
  savedAt: 1_000,
  origins: Object.fromEntries(computers.map(({ id }) => [id, null])),
  computers,
});

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Bot',
  computer: { id: '', name: '' },
};

const seen = <A,>(read: () => A | null | undefined | false) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 200; tries++) {
      const value = read();
      if (value !== null && value !== undefined && value !== false)
        return value;
      yield* Effect.promise(
        () => new Promise<void>((done) => setTimeout(done, 20)),
      );
    }
    return yield* Effect.die(new Error('never drawn'));
  });

let moved: Array<{ readonly path: string; readonly replace: boolean }>;
let shownAt: SubscriptionRef.SubscriptionRef<string>;

const drawBot = Effect.gen(function* () {
  const protocol = yield* inTab(fakeServer as unknown as AnyPluginServer, {
    database: 'bot-view-test',
    table: (source) => Memory.bind(source).layer,
  }).pipe(Effect.orDie);
  const path = yield* SubscriptionRef.make('/');
  const instances = listed([
    computer('ada', 'Ada-MacBook'),
    computer('mini', 'studio-mini'),
  ]);
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => Stream.concat(Stream.make(instances), Stream.never),
      protocol: () => protocol,
      status: () => Effect.void,
    }),
  );
  const wires: HostWires = {
    host: inProcess(
      SandboxApi,
      SandboxApi.toLayer({
        Watch: () =>
          SubscriptionRef.changes(path).pipe(
            Stream.map((at) => ({ ...STATE, path: at })),
          ),
        Navigate: (move) =>
          Effect.andThen(
            Effect.sync(() => void moved.push(move)),
            SubscriptionRef.set(path, move.path),
          ),
        Toast: () => Effect.void,
        Confirm: () => Effect.succeed(true),
        Copy: () => Effect.void,
        Open: () => Effect.void,
      }),
    ),
    api: null,
    account: Layer.merge(links, MemoryStore.make()),
  };
  const Nested = botPage.Nested!;
  shownAt = path;
  root.render(
    <>
      <aside>
        <HostProvider page={botPage} wires={wires}>
          <Nested />
        </HostProvider>
      </aside>
      <main>
        <HostProvider page={botPage} wires={wires}>
          <botPage.Page />
        </HostProvider>
      </main>
    </>,
  );
});

const pressN = () =>
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true }),
  );

const panel = () => host.querySelector<HTMLElement>('aside [data-nested]');
const page = () => host.querySelector<HTMLElement>('main [data-place="page"]');

const radioFor = (name: string) =>
  [...document.body.querySelectorAll('label')]
    .find((label) => label.textContent?.includes(name))
    ?.querySelector<HTMLElement>('[role="radio"]') ?? null;

describe('the bot Plugin, drawn as its page', () => {
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
    MotionGlobalConfig.instantAnimations = true;
    moved = [];
  });

  afterEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    MotionGlobalConfig.instantAnimations = false;
  });

  it(
    'lists the chats of each Instance beside its placeholder page, starts one from N, and follows the App back and forth',
    () =>
      run(
        Effect.gen(function* () {
          yield* drawBot;
          const groups = yield* seen(() => {
            const found = panel()?.querySelectorAll('section');
            return found?.length === 2 ? found : null;
          });
          expect(panel()?.querySelector('h2')?.textContent).toBe('Chats');
          expect(groups[0]?.textContent).toContain('Ada-MacBook / default');
          expect(groups[1]?.textContent).toContain('studio-mini / default');
          yield* seen(() => panel()?.textContent?.includes('No chats yet.'));
          expect(page()?.querySelector('h1')?.textContent).toBe('Bot');
          expect(page()?.textContent).toContain('Pick a chat');

          const newChat = yield* seen(() =>
            host.querySelector<HTMLButtonElement>(
              '[aria-label="New chat"]:not(:disabled)',
            ),
          );
          expect(newChat.getAttribute('aria-keyshortcuts')).toBe('n');
          yield* Effect.sleep('100 millis');
          pressN();
          const mini = yield* seen(() => radioFor('studio-mini'));
          mini.click();
          yield* seen(
            () =>
              radioFor('studio-mini')?.getAttribute('aria-checked') === 'true',
          );
          const start = yield* seen(() =>
            [...document.body.querySelectorAll('button')].find(
              (button) =>
                button.textContent === 'Start chat' && !button.disabled,
            ),
          );
          start.closest('form')!.requestSubmit();

          yield* seen(
            () => page()?.querySelector('h1')?.textContent === 'New chat',
          );
          const row = yield* seen(() =>
            panel()?.querySelector<HTMLAnchorElement>('a[aria-current="page"]'),
          );
          expect(row.textContent).toContain('New chat');
          expect(row.getAttribute('href')).toMatch(/^\/mini\/default\//);
          expect(moved.at(-1)?.path).toBe(row.getAttribute('href'));
          expect(page()?.querySelector('textarea[name="text"]')).not.toBeNull();

          const mine = row.getAttribute('href')!;
          const theirs = mine.replace('/mini/', '/ada/');
          const current = () =>
            panel()
              ?.querySelector('a[aria-current="page"]')
              ?.getAttribute('href');
          yield* SubscriptionRef.set(shownAt, theirs);
          yield* seen(() => current() === theirs);
          expect(page()?.textContent).toContain('Ada-MacBook ·');
          yield* SubscriptionRef.set(shownAt, mine);
          yield* seen(() => current() === mine);
          expect(page()?.textContent).toContain('studio-mini ·');
        }),
      ),
    20_000,
  );
});
