import {
  Deferred,
  Duration,
  Effect,
  Exit,
  Queue,
  Ref,
  Schedule,
  Schema,
  Stream,
} from 'effect';
import { describe, expect, it } from 'vitest';
import {
  CallFailed,
  CallsRpc,
  ChatRpc,
  type ComputersState,
  ComputersRpc,
  FileNotFound,
  FilesRpc,
  HostRefused,
  InstalledPage,
  Insets,
  LifecycleRpc,
  noChat,
  noPhoneState,
  PageState,
  PageVersion,
  PhoneRpc,
  SAVE_FILE_MAX,
  Theme,
  type TidyAsked,
  type Tidied,
  zeroInsets,
} from '../index.js';
import { across, run } from './port.js';

const SOON = Duration.seconds(2);

const stoppedWhenCancelled = <A>(stopped: Deferred.Deferred<void>, every: A) =>
  Stream.fromSchedule(Schedule.spaced('5 millis')).pipe(
    Stream.map(() => every),
    Stream.ensuring(Deferred.succeed(stopped, undefined)),
  );

describe('Computers: what the page shows, and on which Computers', () => {
  const state: ComputersState = {
    account: 'ada',
    storage: 'ephemeral',
    computers: [
      {
        id: 'c1',
        name: 'Ada-MacBook',
        online: true,
        kind: 'mac',
        version: '1.2.0',
        status: { _tag: 'Ready' },
      },
    ],
  };

  it('streams the account, its Computers and the storage mode, and stops when the page lets go', () =>
    run(
      Effect.gen(function* () {
        const stopped = yield* Deferred.make<void>();
        const rpc = yield* across(
          ComputersRpc,
          ComputersRpc.toLayer({
            Computers: () => stoppedWhenCancelled(stopped, state),
          }),
        );
        const seen = yield* rpc
          .Computers()
          .pipe(Stream.take(2), Stream.runCollect);
        expect(seen).toEqual([state, state]);
        yield* Deferred.await(stopped).pipe(Effect.timeout(SOON));
      }),
    ));
});

describe('Calls: a Computer’s Plugin server, its payload opaque to the Host', () => {
  const handlers = CallsRpc.toLayer({
    Call: ({ computer, action, input }) =>
      action === 'add'
        ? Effect.succeed({ computer, added: input ?? null })
        : action === 'missing'
          ? Effect.fail(new CallFailed({ error: { _tag: 'NotFound', id: 7 } }))
          : Effect.fail(new HostRefused({ why: `no ${computer}` })),
    Stream: () => Stream.make(1, 2, 3),
    Restart: ({ computer }) =>
      computer === 'c1'
        ? Effect.void
        : Effect.fail(new HostRefused({ why: `no ${computer}` })),
  });

  it('restarts the Plugin on one Computer, or says why it can’t', () =>
    run(
      Effect.gen(function* () {
        const rpc = yield* across(CallsRpc, handlers);
        yield* rpc.Restart({ computer: 'c1' });
        expect(yield* Effect.flip(rpc.Restart({ computer: 'c9' }))).toEqual(
          new HostRefused({ why: 'no c9' }),
        );
      }),
    ));

  it('answers a call with what the Computer answered, untouched', () =>
    run(
      Effect.gen(function* () {
        const rpc = yield* across(CallsRpc, handlers);
        expect(
          yield* rpc.Call({
            computer: 'c1',
            action: 'add',
            input: { text: 'milk' },
          }),
        ).toEqual({ computer: 'c1', added: { text: 'milk' } });
        expect(yield* rpc.Call({ computer: 'c1', action: 'add' })).toEqual({
          computer: 'c1',
          added: null,
        });
      }),
    ));

  it('passes the action’s own error back encoded, apart from a refusal', () =>
    run(
      Effect.gen(function* () {
        const rpc = yield* across(CallsRpc, handlers);
        expect(
          yield* Effect.flip(rpc.Call({ computer: 'c1', action: 'missing' })),
        ).toEqual(new CallFailed({ error: { _tag: 'NotFound', id: 7 } }));
        expect(
          yield* Effect.flip(rpc.Call({ computer: 'c9', action: 'other' })),
        ).toEqual(new HostRefused({ why: 'no c9' }));
      }),
    ));

  it('stops a stream on the Hub when the page cancels it', () =>
    run(
      Effect.gen(function* () {
        const stopped = yield* Deferred.make<void>();
        const rpc = yield* across(
          CallsRpc,
          CallsRpc.toLayer({
            Call: () => Effect.succeed(null),
            Stream: () => stoppedWhenCancelled(stopped, { tick: true }),
            Restart: () => Effect.void,
          }),
        );
        const seen = yield* rpc
          .Stream({ computer: 'c1', action: 'ticks' })
          .pipe(Stream.take(3), Stream.runCollect);
        expect(seen).toHaveLength(3);
        yield* Deferred.await(stopped).pipe(Effect.timeout(SOON));
      }),
    ));
});

describe('Files: a Plugin’s Files on one Computer', () => {
  const handlers = FilesRpc.toLayer({
    ReadFile: ({ path, range }) =>
      path === 'talk.mp4'
        ? Stream.make(
            { _tag: 'Head' as const, size: 3, type: 'video/mp4' },
            {
              _tag: 'Bytes' as const,
              bytes: new Uint8Array([1, 2, 3]).slice(range?.offset ?? 0),
            },
          )
        : Stream.fail(new FileNotFound({ path })),
    FileLink: ({ computer, path }) =>
      computer === 'c1'
        ? Effect.succeed({ url: `https://link/${path}`, until: 10 })
        : Effect.fail(new HostRefused({ why: 'offline' })),
  });

  it('streams a file’s head, then its bytes', () =>
    run(
      Effect.gen(function* () {
        const rpc = yield* across(FilesRpc, handlers);
        const parts = yield* rpc
          .ReadFile({
            computer: 'c1',
            path: 'talk.mp4',
            range: { offset: 1, length: 2 },
          })
          .pipe(Stream.runCollect);
        expect(parts).toEqual([
          { _tag: 'Head', size: 3, type: 'video/mp4' },
          { _tag: 'Bytes', bytes: new Uint8Array([2, 3]) },
        ]);
        expect(
          yield* rpc.FileLink({ computer: 'c1', path: 'talk.mp4' }),
        ).toEqual({ url: 'https://link/talk.mp4', until: 10 });
      }),
    ));

  it('says a file is missing apart from a refusal', () =>
    run(
      Effect.gen(function* () {
        const rpc = yield* across(FilesRpc, handlers);
        expect(
          yield* Effect.flip(
            Stream.runDrain(rpc.ReadFile({ computer: 'c1', path: 'gone.txt' })),
          ),
        ).toEqual(new FileNotFound({ path: 'gone.txt' }));
        expect(
          yield* Effect.flip(rpc.FileLink({ computer: 'c2', path: 'a.txt' })),
        ).toEqual(new HostRefused({ why: 'offline' }));
      }),
    ));
});

describe('Phone: feel, notify, download and shared links', () => {
  it('passes a touch and a note on, and refuses a download where there is no phone', () =>
    run(
      Effect.gen(function* () {
        const felt = yield* Ref.make<ReadonlyArray<string>>([]);
        const rpc = yield* across(
          PhoneRpc,
          PhoneRpc.toLayer({
            Phone: () => Stream.make(noPhoneState),
            Feel: ({ touch }) => Ref.update(felt, (all) => [...all, touch]),
            Notify: ({ title }) => Ref.update(felt, (all) => [...all, title]),
            Download: () => Effect.fail(new HostRefused({ why: 'no phone' })),
            ReadDownload: () =>
              Effect.fail(new HostRefused({ why: 'no phone' })),
            RemoveDownload: () => Effect.void,
            TakeLink: () => Effect.fail(new HostRefused({ why: 'not given' })),
            OpenLink: () => Effect.void,
            SaveFile: () => Effect.void,
          }),
        );
        expect(yield* rpc.Phone().pipe(Stream.runCollect)).toEqual([
          noPhoneState,
        ]);
        yield* rpc.Feel({ touch: 'tap' });
        yield* rpc.Notify({ title: 'Done', body: 'It is done' });
        expect(yield* Ref.get(felt)).toEqual(['tap', 'Done']);
        expect(
          yield* Effect.flip(
            rpc.Download({ id: 'd1', url: 'https://a', title: 'A' }),
          ),
        ).toEqual(new HostRefused({ why: 'no phone' }));
      }),
    ));
});

describe('Phone: a link opened and a file saved outside the page', () => {
  const asked = (heard: Ref.Ref<ReadonlyArray<string>>) =>
    PhoneRpc.toLayer({
      Phone: () => Stream.make(noPhoneState),
      Feel: () => Effect.void,
      Notify: () => Effect.void,
      Download: () => Effect.void,
      ReadDownload: () => Effect.fail(new HostRefused({ why: 'no phone' })),
      RemoveDownload: () => Effect.void,
      TakeLink: () => Effect.void,
      OpenLink: ({ url }) =>
        url.startsWith('http://')
          ? Effect.fail(new HostRefused({ why: 'only https here' }))
          : Ref.update(heard, (all) => [...all, url]),
      SaveFile: ({ name, type, bytes }) =>
        Ref.update(heard, (all) => [
          ...all,
          `${name} ${type} ${bytes.byteLength}`,
        ]),
    });

  it('hands the Hub an https link to open and a file to save, or says why not', () =>
    run(
      Effect.gen(function* () {
        const heard = yield* Ref.make<ReadonlyArray<string>>([]);
        const rpc = yield* across(PhoneRpc, asked(heard));
        yield* rpc.OpenLink({ url: 'https://example.com/a?b=1' });
        yield* rpc.SaveFile({
          name: 'Lesson one.txt',
          type: 'text/plain;charset=utf-8',
          bytes: new Uint8Array([104, 105]),
        });
        expect(yield* Ref.get(heard)).toEqual([
          'https://example.com/a?b=1',
          'Lesson one.txt text/plain;charset=utf-8 2',
        ]);
        expect(
          yield* Effect.flip(rpc.OpenLink({ url: 'http://example.com' })),
        ).toEqual(new HostRefused({ why: 'only https here' }));
      }),
    ));

  it('never sends a link that is not http or https, nor a file name with a folder', () =>
    run(
      Effect.gen(function* () {
        const heard = yield* Ref.make<ReadonlyArray<string>>([]);
        const rpc = yield* across(PhoneRpc, asked(heard));
        for (const url of [
          'javascript:alert(1)',
          'file:///etc/passwd',
          'data:text/html,hi',
          'https://ada:secret@example.com',
          'not a url',
        ])
          expect(
            Exit.isFailure(yield* Effect.exit(rpc.OpenLink({ url }))),
          ).toBe(true);
        for (const name of ['../x.txt', 'a/b.txt', 'a\\b', '', '..'])
          expect(
            Exit.isFailure(
              yield* Effect.exit(
                rpc.SaveFile({
                  name,
                  type: 'text/plain',
                  bytes: new Uint8Array(),
                }),
              ),
            ),
          ).toBe(true);
        expect(
          Exit.isFailure(
            yield* Effect.exit(
              rpc.SaveFile({
                name: 'big.bin',
                type: 'application/octet-stream',
                bytes: new Uint8Array(SAVE_FILE_MAX + 1),
              }),
            ),
          ),
        ).toBe(true);
        expect(yield* Ref.get(heard)).toEqual([]);
      }),
    ));
});

describe('Chat: the Chat in every App', () => {
  it('streams a Chat’s events, and stops them when the page lets go', () =>
    run(
      Effect.gen(function* () {
        const stopped = yield* Deferred.make<void>();
        const rpc = yield* across(
          ChatRpc,
          ChatRpc.toLayer({
            ...noChat('unused'),
            ChatOpen: ({ chat }) =>
              stoppedWhenCancelled(stopped, {
                _tag: 'Noted' as const,
                text: chat,
                at: 1,
              }),
          }),
        );
        const seen = yield* rpc
          .ChatOpen({ computer: 'c1', chat: 'k1' })
          .pipe(Stream.take(1), Stream.runCollect);
        expect(seen).toEqual([{ _tag: 'Noted', text: 'k1', at: 1 }]);
        yield* Deferred.await(stopped).pipe(Effect.timeout(SOON));
      }),
    ));

  it('refuses every Chat call, with why, where a Hub has no Chat', () =>
    run(
      Effect.gen(function* () {
        const away = noChat('Chat is not here yet');
        expect(Object.keys(away)).toEqual([...ChatRpc.requests.keys()]);
        const rpc = yield* across(ChatRpc, ChatRpc.toLayer(away));
        const refused = new HostRefused({ why: 'Chat is not here yet' });
        expect(yield* Effect.flip(rpc.Chats())).toEqual(refused);
        expect(
          yield* Effect.flip(
            Stream.runDrain(rpc.ChatOpen({ computer: 'c1', chat: 'k1' })),
          ),
        ).toEqual(refused);
      }),
    ));
});

describe('Lifecycle: drawn, immersive, theme, insets, updates and Tidy', () => {
  const page: PageState = {
    insets: { top: 44, right: 0, bottom: 34, left: 0 },
    screen: zeroInsets,
    theme: 'dark',
    version: { version: 'abc123', note: 'First', builtAt: null },
    installed: null,
  };

  const updating: PageState = {
    ...page,
    update: { state: 'updating', served: 'def456' },
  };

  const lifecycle = (
    told: Queue.Queue<string>,
    plans: Queue.Queue<TidyAsked>,
    tidied: Queue.Queue<Tidied>,
  ) =>
    LifecycleRpc.toLayer({
      Page: () => Stream.make(page, updating),
      Drawn: () => Effect.asVoid(Queue.offer(told, 'drawn')),
      SetImmersive: ({ immersive }) =>
        Effect.asVoid(Queue.offer(told, `immersive ${immersive}`)),
      OpenSettings: () => Effect.fail(new HostRefused({ why: 'no Settings' })),
      CheckForUpdate: () =>
        Effect.fail(new HostRefused({ why: 'not kept here' })),
      UpdateNow: () => Effect.fail(new HostRefused({ why: 'not kept here' })),
      Tidy: () => Stream.fromQueue(plans),
      Tidied: (answer) => Effect.asVoid(Queue.offer(tidied, answer)),
    });

  it('tells the page its insets and theme, and hears it drawn and immersive', () =>
    run(
      Effect.gen(function* () {
        const told = yield* Queue.unbounded<string>();
        const rpc = yield* across(
          LifecycleRpc,
          lifecycle(
            told,
            yield* Queue.unbounded<TidyAsked>(),
            yield* Queue.unbounded<Tidied>(),
          ),
        );
        expect(yield* rpc.Page().pipe(Stream.runCollect)).toEqual([
          page,
          updating,
        ]);
        yield* rpc.Drawn();
        yield* rpc.SetImmersive({ immersive: true });
        expect([yield* Queue.take(told), yield* Queue.take(told)]).toEqual([
          'drawn',
          'immersive true',
        ]);
        expect(yield* Effect.flip(rpc.UpdateNow())).toEqual(
          new HostRefused({ why: 'not kept here' }),
        );
      }),
    ));

  it('names the Hub’s own theme beside its light or dark, which a page from before the name still reads', () => {
    const named: PageState = { ...page, themeName: 'midnight' };
    const encoded = Schema.encodeSync(PageState)(named);
    expect(Schema.decodeUnknownSync(PageState)(encoded)).toEqual(named);
    const before = Schema.Struct({
      insets: Insets,
      screen: Insets,
      theme: Theme,
      version: Schema.NullOr(PageVersion),
      installed: Schema.NullOr(InstalledPage),
    });
    expect(Schema.decodeUnknownSync(before)(encoded)).toEqual(page);
  });

  it('hands each page across its own port the Plan to tidy, and hears it tidied', () =>
    run(
      Effect.gen(function* () {
        const tidied = yield* Queue.unbounded<Tidied>();
        const page = (plans: Queue.Queue<TidyAsked>) =>
          Effect.gen(function* () {
            const rpc = yield* across(
              LifecycleRpc,
              lifecycle(yield* Queue.unbounded<string>(), plans, tidied),
            );
            return rpc.Tidy().pipe(
              Stream.take(1),
              Stream.runForEach(({ id, plan }) =>
                rpc.Tidied({
                  id,
                  failed: plan._tag === 'Accounts' ? null : 'busy',
                }),
              ),
            );
          });
        const toAda = yield* Queue.unbounded<TidyAsked>();
        const toGrace = yield* Queue.unbounded<TidyAsked>();
        const ada = yield* page(toAda);
        const grace = yield* page(toGrace);
        yield* Queue.offer(toAda, {
          id: 't1',
          plan: { _tag: 'Accounts', keep: ['ada'] },
        });
        yield* Queue.offer(toGrace, {
          id: 't2',
          plan: { _tag: 'Computers', account: 'grace', keep: ['c1'] },
        });
        yield* Effect.all([ada, grace], { concurrency: 2 });
        const answers = [yield* Queue.take(tidied), yield* Queue.take(tidied)];
        expect([...answers].sort((a, b) => a.id.localeCompare(b.id))).toEqual([
          { id: 't1', failed: null },
          { id: 't2', failed: 'busy' },
        ]);
      }),
    ));
});
