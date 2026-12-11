import { Effect, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import {
  SESSION_PATH,
  UI_SERVED_ATTRIBUTE,
} from '@kestack/connect-protocol/forward';
import { liveLine, type LivePlugins } from '@kestack/connect-protocol/live';
import { Transport, Transports } from '../ui/index.ts';
import type { Reach, Session } from '../ui/shared/index.ts';

type Status = LivePlugins[string]['status'];

const doorWorld = () => {
  const asked: Array<string> = [];
  const lines = new Map<string, ReadableStreamDefaultController<Uint8Array>>();
  const state = {
    version: '1.0.0',
    answers: true,
    down: new Set<string>(),
  };
  const line = (version: string, status: Status = { _tag: 'Ready' }) =>
    new TextEncoder().encode(
      liveLine({ todos: { version, title: 'Todos', status, update: null } }),
    );
  const fetched = async (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname;
    asked.push(path);
    if (path === SESSION_PATH)
      return state.answers
        ? Response.json({
            account: 'ada',
            ui: state.version,
            computers: ['mac', 'linux'].map((id) => ({
              id,
              name: id,
              online: true,
              version: state.version,
              status: { _tag: 'Ready' },
            })),
          })
        : new Response('no', { status: 500 });
    const id = path.split('/')[2]!;
    if (path.endsWith('/restart')) return new Response(null, { status: 202 });
    if (state.down.has(id)) return new Response('offline', { status: 503 });
    return new Response(
      new ReadableStream<Uint8Array>({
        start: (controller) => {
          lines.set(id, controller);
          controller.enqueue(line(state.version));
        },
      }),
    );
  };
  vi.stubGlobal('fetch', fetched);
  return {
    asked,
    state,
    say: (id: string, version: string, status?: Status) =>
      lines.get(id)!.enqueue(line(version, status)),
    asks: () => asked.filter((path) => path === SESSION_PATH).length,
  };
};

const opened = (
  use: (page: {
    readonly session: () => Session | undefined;
    readonly reach: () => Reach | undefined;
    readonly reload: (computer: string) => Promise<void>;
  }) => Promise<void>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const transport = yield* Transport;
      let session: Session | undefined;
      let reach: Reach | undefined;
      yield* Effect.forkScoped(
        Stream.runForEach(transport.session, (now) =>
          Effect.sync(() => void (session = now)),
        ),
      );
      yield* Effect.forkScoped(
        Stream.runForEach(transport.reach, (now) =>
          Effect.sync(() => void (reach = now)),
        ),
      );
      yield* Effect.promise(() =>
        use({
          session: () => session,
          reach: () => reach,
          reload: (computer) => Effect.runPromise(transport.reload(computer)),
        }),
      );
    }).pipe(Effect.provide(Transports.real), Effect.scoped),
  );

const served = () => document.documentElement.getAttribute(UI_SERVED_ATTRIBUTE);

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute(UI_SERVED_ATTRIBUTE);
});

it('asks its door once, then hears each Computer on a line of its own', () => {
  const door = doorWorld();
  return opened(async (page) => {
    await vi.waitFor(() =>
      expect(door.asked.toSorted()).toEqual([
        '/c/linux/live',
        '/c/mac/live',
        SESSION_PATH,
      ]),
    );
    door.say('mac', '1.0.0', { _tag: 'Failed', why: 'It broke.' });
    await vi.waitFor(() =>
      expect(page.session()?.computers[0]).toMatchObject({
        id: 'mac',
        online: true,
        status: { _tag: 'Failed', why: 'It broke.' },
      }),
    );
    expect(page.reach()).toEqual({ _tag: 'Answers' });
    expect(door.asks()).toBe(1);
  });
});

it('shows a Computer offline when its line says so, whatever the door last said', () => {
  const door = doorWorld();
  door.state.down.add('mac');
  return opened(async (page) => {
    await vi.waitFor(() =>
      expect(
        page.session()?.computers.map(({ id, online }) => [id, online]),
      ).toEqual([
        ['mac', false],
        ['linux', true],
      ]),
    );
  });
});

it('asks again for a new Version, and tells its page which the door serves', () => {
  const door = doorWorld();
  return opened(async () => {
    await vi.waitFor(() => expect(served()).toBe('1.0.0'));
    door.state.version = '2.0.0';
    door.say('mac', '2.0.0');
    await vi.waitFor(() => expect(served()).toBe('2.0.0'), { timeout: 4_000 });
    expect(door.asks()).toBe(2);
  });
});

it('names no Version to its page while no Computer that has it answers', () => {
  const door = doorWorld();
  door.state.down.add('mac').add('linux');
  return opened(async () => {
    await vi.waitFor(() => expect(served()).toBe(''));
  });
});

it('says Connect is silent when its door does not answer, and keeps what it had', () => {
  const door = doorWorld();
  return opened(async (page) => {
    await vi.waitFor(() => expect(page.session()).toBeDefined());
    door.state.answers = false;
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(page.reach()?._tag).toBe('Silent'), {
      timeout: 4_000,
    });
    expect(page.session()?.computers).toHaveLength(2);
  });
});

it('reloads a Computer and asks again once', () => {
  const door = doorWorld();
  return opened(async (page) => {
    await vi.waitFor(() => expect(page.session()).toBeDefined());
    await page.reload('mac');
    expect(door.asked).toContain('/c/mac/restart');
    expect(door.asks()).toBe(2);
  });
});
