import {
  Effect,
  Exit,
  Fiber,
  Layer,
  Schema,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HostRpc,
  noPhone,
  SAVE_FILE_MAX,
  zeroInsets,
} from '@kestack/connect-host-contract';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { Away } from '../../agents/contract/index.ts';
import type { Agents } from '../../agents/contract/index.ts';
import type {
  Cloud,
  Computer,
  ComputerPlugin,
  Listing,
} from '../../cloud/contract/index.ts';
import { relayOver } from '../../cloud/real/relay.ts';
import type { Phone } from '../../phone/contract/index.ts';
import { makeBoard } from '../real/board.ts';
import { type Hosting, serveHost } from '../real/host.ts';

const CONNECT = 'https://connect.test';
const AT = { plugin: 'notes', account: 'ada' };
const FILE = new TextEncoder().encode('hello world');

class Nope extends Schema.TaggedError<Nope>()('Nope', {
  why: Schema.String,
}) {}

const OnComputer = RpcGroup.make(
  Rpc.make('Echo', {
    payload: { text: Schema.String },
    success: Schema.String,
  }),
  Rpc.make('Fail', { payload: {}, error: Nope }),
  Rpc.make('Ticks', { payload: {}, success: Schema.Number, stream: true }),
);

const answerOnComputer = server(
  OnComputer,
  OnComputer.toLayer({
    Echo: ({ text }) => Effect.succeed(text),
    Fail: () => Effect.fail(new Nope({ why: 'no' })),
    Ticks: () =>
      Stream.iterate(0, (n) => n + 1).pipe(
        Stream.mapEffect((n) => Effect.as(Effect.sleep('5 millis'), n)),
      ),
  }),
);

interface Sent {
  readonly url: string;
  readonly path: string;
  readonly method: string;
  readonly headers: Headers;
  readonly signal: AbortSignal | null | undefined;
}

const fileAnswer = (request: Request, path: string) => {
  if (path.endsWith('/missing.txt'))
    return new Response('gone', { status: 404 });
  const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.get('range') ?? '');
  if (range === null)
    return new Response(FILE, {
      headers: {
        'content-type': 'text/plain',
        'content-length': `${FILE.length}`,
      },
    });
  const from = Number(range[1]);
  const to = Number(range[2]);
  return new Response(FILE.slice(from, to + 1), {
    status: 206,
    headers: {
      'content-type': 'text/plain',
      'content-range': `bytes ${from}-${to}/${FILE.length}`,
    },
  });
};

const serveCloud = () => {
  const sent: Sent[] = [];
  vi.stubGlobal(
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname.replace(/\/$/, '');
      sent.push({
        url: request.url,
        path,
        method: request.method,
        headers: request.headers,
        signal: init?.signal ?? request.signal,
      });
      if (path === '/p/notes/c/c1/rpc') return answerOnComputer(request);
      if (path === '/p/notes/c/c4/rpc')
        return new Response('down', { status: 503 });
      if (path.startsWith('/p/notes/c/c1/files/'))
        return fileAnswer(request, path);
      if (path === '/p/notes/link')
        return Response.json({ url: '/p/notes/file/token', until: 99 });
      return new Response('nothing here', { status: 404 });
    },
  );
  return sent;
};

afterEach(() => vi.unstubAllGlobals());

const running = (plugin: string, version = '1.0.0'): ComputerPlugin => ({
  plugin,
  title: null,
  on: true,
  runner: 'process',
  running: true,
  status: null,
  update: null,
  takesLinks: false,
  version,
});

const computer = (
  id: string,
  plugins: ReadonlyArray<ComputerPlugin>,
): Computer => ({
  id,
  name: `Mac ${id}`,
  reported: id,
  kind: 'mac',
  online: true,
  lastSeen: 0,
  outdated: false,
  plugins,
});

const C1 = computer('c1', [running('notes', '1.2.0')]);
const C2 = computer('c2', [running('photos')]);
const C3 = computer('c3', [running('notes')]);
const C4 = computer('c4', [running('notes')]);

const listed = (computers: ReadonlyArray<Computer>): Listing => ({
  _tag: 'Listed',
  computers,
  plugins: [],
});

const felt: string[] = [];

const outside: string[] = [];

const phone = {
  state: () =>
    Stream.make({ offers: { ...noPhone, feel: true }, downloads: [] }),
  feel: (touch: string) => Effect.sync(() => void felt.push(touch)),
  openLink: (at: { readonly plugin: string }, url: string) =>
    Effect.sync(() => void outside.push(`${at.plugin} opens ${url}`)),
  saveFile: (
    at: { readonly plugin: string },
    file: { readonly name: string; readonly bytes: Uint8Array },
  ) =>
    Effect.sync(
      () =>
        void outside.push(
          `${at.plugin} saves ${file.name} ${file.bytes.byteLength}`,
        ),
    ),
} as unknown as Phone['Service'];

const Untrusted = RpcGroup.make(
  Rpc.make('OpenLink', { payload: { url: Schema.String } }),
  Rpc.make('SaveFile', {
    payload: {
      name: Schema.String,
      type: Schema.String,
      bytes: Schema.Uint8Array,
    },
  }),
);

const untrusted = (hosting: Hosting) =>
  Effect.gen(function* () {
    const { port1, port2 } = yield* Effect.acquireRelease(
      Effect.sync(() => new MessageChannel()),
      ({ port1: one, port2: other }) =>
        Effect.sync(() => {
          one.close();
          other.close();
        }),
    );
    yield* Layer.build(serveHost(port2, hosting) as Layer.Layer<never>);
    const context = yield* Layer.build(client(Untrusted, port1));
    return yield* RpcClient.make(Untrusted).pipe(
      Effect.provideContext(context),
    );
  });

const agents = {
  models: ({ computer: id }: { readonly computer: string }) =>
    id === 'c1'
      ? Effect.succeed([{ provider: 'claude', model: 'opus' }])
      : Effect.fail(new Away({ why: 'Too old.', tooOld: true })),
  chats: () => Effect.succeed([]),
  cancel: () =>
    Effect.fail(new Away({ why: 'That Computer is away.', tooOld: false })),
} as unknown as Agents['Service'];

const world = Effect.gen(function* () {
  const ada = yield* SubscriptionRef.make<Listing>(listed([C1, C2, C4]));
  const bob = yield* SubscriptionRef.make(listed([C3]));
  const board = yield* makeBoard;
  const cloud = {
    ...relayOver(CONNECT, (account) =>
      Effect.succeed({
        credentials: 'include',
        headers: { 'expect-user': account },
      }),
    ),
    listing: (account: string) =>
      SubscriptionRef.changes(account === 'ada' ? ada : bob),
  } as unknown as Cloud['Service'];
  const signedIn = yield* SubscriptionRef.make<ReadonlyArray<string>>([
    'ada',
    'bob',
  ]);
  const hosting = (local = false): Hosting => ({
    at: AT,
    local,
    signedIn: SubscriptionRef.changes(signedIn),
    cloud,
    phone,
    agents,
    board,
    around: {
      space: Stream.make({
        insets: zeroInsets,
        screen: zeroInsets,
        keyboard: 0,
      }),
      theme: Stream.make({ theme: 'dark' as const, themeName: 'midnight' }),
    },
  });
  return { ada, board, hosting, signedIn };
});

const connected = (hosting: Hosting) =>
  Effect.gen(function* () {
    const { port1, port2 } = yield* Effect.acquireRelease(
      Effect.sync(() => new MessageChannel()),
      ({ port1: one, port2: other }) =>
        Effect.sync(() => {
          one.close();
          other.close();
        }),
    );
    yield* Layer.build(serveHost(port2, hosting) as Layer.Layer<never>);
    const context = yield* Layer.build(client(HostRpc, port1));
    return yield* RpcClient.make(HostRpc).pipe(Effect.provideContext(context));
  });

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const collected = <A, E>(stream: Stream.Stream<A, E>, count: number) =>
  Effect.map(Stream.runCollect(Stream.take(stream, count)), (all) =>
    Array.from(all),
  );

const until = (check: () => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 200 && !check(); tries++)
      yield* Effect.sleep('5 millis');
    return check();
  });

describe('Computers', () => {
  it('streams the account, the Computers running this app, and the storage', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const { ada, hosting } = yield* world;
        const host = yield* connected(hosting());
        const fiber = yield* Effect.forkChild(collected(host.Computers(), 2));
        yield* Effect.sleep('20 millis');
        yield* SubscriptionRef.set(ada, listed([C1, C2]));
        const [first, second] = yield* Fiber.join(fiber);
        expect(first?.account).toBe('ada');
        expect(first?.storage).toBe('ephemeral');
        expect(first?.computers.map(({ id }) => id)).toEqual(['c1', 'c4']);
        expect(first?.computers[0]?.version).toBe('1.2.0');
        expect(second?.computers.map(({ id }) => id)).toEqual(['c1']);

        const phoneHost = yield* connected(hosting(true));
        const [kept] = yield* collected(phoneHost.Computers(), 1);
        expect(kept?.storage).toBe('persistent');
      }),
    ));

  it('says which Computers need an update before this app works there', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const { ada, hosting } = yield* world;
        const behind = (required: boolean, requiredPlugins: string[]) => ({
          cli: null,
          plugins: [],
          required,
          requiredPlugins,
        });
        yield* SubscriptionRef.set(
          ada,
          listed([
            { ...C1, behind: behind(true, []) },
            { ...C3, behind: behind(false, ['notes']) },
            { ...C4, behind: behind(false, ['photos']) },
          ]),
        );
        const host = yield* connected(hosting());
        const [shown] = yield* collected(host.Computers(), 1);
        expect(
          shown?.computers.map(({ id, updateRequired }) => [
            id,
            updateRequired,
          ]),
        ).toEqual([
          ['c1', true],
          ['c3', true],
          ['c4', false],
        ]);
      }),
    ));
});

describe('Calls', () => {
  it('relays a Call to /p/<plugin>/c/<computer>/rpc and returns the answer', () =>
    run(
      Effect.gen(function* () {
        const sent = serveCloud();
        const host = yield* connected((yield* world).hosting());
        const answer = yield* host.Call({
          computer: 'c1',
          action: 'Echo',
          input: { text: 'hi' },
        });
        expect(answer).toBe('hi');
        expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual([
          'POST /p/notes/c/c1/rpc',
        ]);
        expect(sent[0]?.url).toBe(`${CONNECT}/p/notes/c/c1/rpc/`);
        expect(sent[0]?.headers.get('expect-user')).toBe('ada');
      }),
    ));

  it('tells CallFailed, the app’s own error, from HostRefused', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const host = yield* connected((yield* world).hosting());
        const failed = yield* Effect.flip(
          host.Call({ computer: 'c1', action: 'Fail', input: {} }),
        );
        expect(failed).toMatchObject({
          _tag: 'CallFailed',
          error: { _tag: 'Nope', why: 'no' },
        });
        const refused = yield* Effect.flip(
          host.Call({ computer: 'c4', action: 'Echo', input: { text: 'hi' } }),
        );
        expect(refused).toMatchObject({
          _tag: 'HostRefused',
          why: 'The Computer didn’t answer.',
        });
      }),
    ));

  it('relays a Stream and cancels it upstream when the app cancels', () =>
    run(
      Effect.gen(function* () {
        const sent = serveCloud();
        const host = yield* connected((yield* world).hosting());
        const ticks = yield* collected(
          host.Stream({ computer: 'c1', action: 'Ticks', input: {} }),
          3,
        );
        expect(ticks).toEqual([0, 1, 2]);
        expect(sent.map(({ path }) => path)).toEqual(['/p/notes/c/c1/rpc']);
        const aborted = yield* until(() => sent[0]?.signal?.aborted === true);
        expect(aborted).toBe(true);
      }),
    ));
});

describe('Reach', () => {
  it('never reaches another app’s Computer or another account’s', () =>
    run(
      Effect.gen(function* () {
        const sent = serveCloud();
        const host = yield* connected((yield* world).hosting());
        const elsewhere = yield* Effect.flip(
          host.Call({ computer: 'c2', action: 'Echo', input: { text: 'x' } }),
        );
        const theirs = yield* Effect.flip(
          host.Call({ computer: 'c3', action: 'Echo', input: { text: 'x' } }),
        );
        const theirFile = yield* Effect.flip(
          Stream.runDrain(host.ReadFile({ computer: 'c3', path: 'a.txt' })),
        );
        const theirLink = yield* Effect.flip(
          host.FileLink({ computer: 'c3', path: 'a.txt' }),
        );
        for (const refused of [elsewhere, theirs, theirFile, theirLink])
          expect(refused).toMatchObject({
            _tag: 'HostRefused',
            why: 'That Computer doesn’t run this app for you.',
          });
        expect(sent).toEqual([]);

        yield* host.Call({
          computer: 'c1',
          action: 'Echo',
          input: { text: 'x' },
        });
        yield* host.FileLink({ computer: 'c1', path: 'a.txt' });
        for (const { path } of sent)
          expect(path.startsWith('/p/notes/')).toBe(true);
      }),
    ));
});

describe('Files', () => {
  it('reads a range of a file', () =>
    run(
      Effect.gen(function* () {
        const sent = serveCloud();
        const host = yield* connected((yield* world).hosting());
        const parts = yield* collected(
          host.ReadFile({
            computer: 'c1',
            path: 'notes/a b.txt',
            range: { offset: 6, length: 5 },
          }),
          100,
        );
        expect(parts[0]).toEqual({
          _tag: 'Head',
          size: 11,
          type: 'text/plain',
        });
        const bytes = parts.flatMap((part) =>
          part._tag === 'Bytes' ? Array.from(part.bytes) : [],
        );
        expect(new TextDecoder().decode(new Uint8Array(bytes))).toBe('world');
        expect(sent[0]?.path).toBe('/p/notes/c/c1/files/notes/a%20b.txt');
        expect(sent[0]?.headers.get('range')).toBe('bytes=6-10');

        const missing = yield* Effect.flip(
          Stream.runDrain(
            host.ReadFile({ computer: 'c1', path: 'missing.txt' }),
          ),
        );
        expect(missing).toMatchObject({
          _tag: 'FileNotFound',
          path: 'missing.txt',
        });

        const link = yield* host.FileLink({ computer: 'c1', path: 'a.txt' });
        expect(link).toEqual({
          url: `${CONNECT}/p/notes/file/token`,
          until: 99,
        });
      }),
    ));
});

describe('Lifecycle', () => {
  it('passes Drawn, SetImmersive and OpenSettings to the Hub', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const { board, hosting } = yield* world;
        const host = yield* connected(hosting());
        const fiber = yield* Effect.forkChild(collected(board.events(AT), 3));
        yield* Effect.sleep('10 millis');
        yield* host.Drawn();
        yield* host.SetImmersive({ immersive: true });
        yield* host.OpenSettings({ place: 'computers' });
        expect(yield* Fiber.join(fiber)).toEqual([
          { _tag: 'Ready' },
          { _tag: 'Fills', fills: true },
          { _tag: 'SettingsAsked', place: 'computers' },
        ]);
      }),
    ));

  it('gives the page its state, its theme by name too, and refuses updates on the web', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const host = yield* connected((yield* world).hosting());
        const [page] = yield* collected(host.Page(), 1);
        expect(page).toEqual({
          insets: zeroInsets,
          screen: zeroInsets,
          theme: 'dark',
          themeName: 'midnight',
          version: null,
          installed: null,
          account: 'ada',
          storage: 'ephemeral',
        });
        expect(yield* Effect.flip(host.CheckForUpdate())).toMatchObject({
          _tag: 'HostRefused',
        });
      }),
    ));

  it('tells a page opened offline whose it is and what storage it has, before any Computer', () =>
    run(
      Effect.gen(function* () {
        const { ada, hosting } = yield* world;
        yield* SubscriptionRef.set(ada, {
          _tag: 'Unreachable',
          reason: 'This phone is offline.',
        });
        const host = yield* connected(hosting(true));
        const [page] = yield* collected(host.Page(), 1);
        expect(page).toMatchObject({ account: 'ada', storage: 'persistent' });
      }),
    ));

  it('asks the app to Tidy to the Computers that still run it', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const { ada, hosting } = yield* world;
        const host = yield* connected(hosting());
        const fiber = yield* Effect.forkChild(collected(host.Tidy(), 2));
        yield* Effect.sleep('20 millis');
        yield* SubscriptionRef.set(ada, listed([C4]));
        expect(yield* Fiber.join(fiber)).toEqual([
          {
            id: 'ada/0',
            plan: { _tag: 'Computers', account: 'ada', keep: ['c1', 'c4'] },
          },
          {
            id: 'ada/1',
            plan: { _tag: 'Computers', account: 'ada', keep: ['c4'] },
          },
        ]);
        yield* host.Tidied({ id: 'ada/1', failed: null });
      }),
    ));

  it('on the phone, also asks the app to keep only the Accounts still signed in here, again when one signs out', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const { signedIn, hosting } = yield* world;
        const host = yield* connected(hosting(true));
        const fiber = yield* Effect.forkChild(
          collected(
            host
              .Tidy()
              .pipe(Stream.filter(({ plan }) => plan._tag === 'Accounts')),
            2,
          ),
        );
        yield* Effect.sleep('20 millis');
        yield* SubscriptionRef.set(signedIn, ['ada']);
        expect(yield* Fiber.join(fiber)).toEqual([
          {
            id: 'ada/accounts/0',
            plan: { _tag: 'Accounts', keep: ['ada', 'bob'] },
          },
          { id: 'ada/accounts/1', plan: { _tag: 'Accounts', keep: ['ada'] } },
        ]);
      }),
    ));

  it('on the web, never asks a page to tidy other Accounts, as a sandboxed page keeps nothing', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const { signedIn, hosting } = yield* world;
        const host = yield* connected(hosting(false));
        const fiber = yield* Effect.forkChild(collected(host.Tidy(), 1));
        yield* SubscriptionRef.set(signedIn, ['ada']);
        const [first] = yield* Fiber.join(fiber);
        expect(first?.plan._tag).toBe('Computers');
      }),
    ));
});

describe('Phone', () => {
  it('streams what the phone offers and refuses a link it never gave', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const host = yield* connected((yield* world).hosting());
        const [state] = yield* collected(host.Phone(), 1);
        expect(state).toEqual({
          offers: { ...noPhone, feel: true },
          downloads: [],
          links: [],
        });
        yield* host.Feel({ touch: 'tap' });
        expect(felt).toContain('tap');
        expect(yield* Effect.flip(host.TakeLink({ id: 'l1' }))).toMatchObject({
          _tag: 'HostRefused',
        });
      }),
    ));
});

describe('Outside the page', () => {
  it('opens the page’s https link and saves its file, for this app only', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        outside.length = 0;
        const host = yield* connected((yield* world).hosting());
        yield* host.OpenLink({ url: 'https://example.com/post' });
        yield* host.SaveFile({
          name: 'notes.txt',
          type: 'text/plain',
          bytes: new Uint8Array([1, 2, 3]),
        });
        expect(outside).toEqual([
          'notes opens https://example.com/post',
          'notes saves notes.txt 3',
        ]);
      }),
    ));

  it('never acts on a link or a file the contract does not allow, whatever the page sends', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        outside.length = 0;
        const page = yield* untrusted((yield* world).hosting());
        for (const url of ['javascript:alert(1)', 'file:///etc/passwd', ''])
          expect(
            Exit.isFailure(yield* Effect.exit(page.OpenLink({ url }))),
          ).toBe(true);
        for (const file of [
          { name: '../x', type: 'text/plain', bytes: new Uint8Array(1) },
          { name: 'a.txt', type: 'not a type', bytes: new Uint8Array(1) },
          {
            name: 'big.bin',
            type: 'application/octet-stream',
            bytes: new Uint8Array(SAVE_FILE_MAX + 1),
          },
        ])
          expect(Exit.isFailure(yield* Effect.exit(page.SaveFile(file)))).toBe(
            true,
          );
        expect(outside).toEqual([]);
      }),
    ));
});

describe('Chat', () => {
  it('lists the account’s Computers with their models and refuses when away', () =>
    run(
      Effect.gen(function* () {
        serveCloud();
        const host = yield* connected((yield* world).hosting());
        const choices = yield* host.ChatChoices();
        expect(choices).toEqual([
          {
            id: 'c1',
            name: 'Mac c1',
            online: true,
            tooOld: false,
            models: [{ provider: 'claude', model: 'opus' }],
          },
          { id: 'c2', name: 'Mac c2', online: true, tooOld: true, models: [] },
          { id: 'c4', name: 'Mac c4', online: true, tooOld: true, models: [] },
        ]);
        expect(yield* host.Chats()).toEqual([]);
        expect(
          yield* Effect.flip(host.ChatCancel({ computer: 'c1', chat: 'x' })),
        ).toMatchObject({ _tag: 'HostRefused', why: 'That Computer is away.' });
      }),
    ));
});
