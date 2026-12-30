import { Context, Effect, Layer, Ref, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { answerAt } from '../../actor-tab/effects/answer.ts';
import { connect } from '../../app.tsx';
import {
  KabukiSession,
  dialSessions,
  remoteKabukiSessionLayer,
} from '../../devtools.ts';
import { inPage } from '../../services/kabuki-session/real/index.ts';
import { started } from '../../services/kabuki-session/tests/diary.ts';
import { PROTOCOL, TabRpcs, dialUrl } from '../rpc/contract/index.ts';
import type { Refusal } from '../rpc/contract/index.ts';
import { answered } from '../rpc/session/real/index.ts';
import { devtools, freePort, get, namesOnceThere, run } from './serve.ts';

const TOKEN = 'right-token';

const asked = (port: number, query: string, headers = {}) =>
  get(port, `/kabuki/connect?app=Diary${query}`, headers);

const refusedAt = (port: number, protocol: number) =>
  Effect.gen(function* () {
    const { app } = yield* started;
    const told = yield* Ref.make<Refusal | null>(null);
    yield* answerAt(
      dialUrl(`http://127.0.0.1:${port}`, {
        name: 'diary',
        url: 'http://localhost:5173/',
        app: 'Diary',
        kind: 'Page',
        isOnFakes: false,
        environment: 'test',
        takeOver: false,
        protocol,
      }),
      Layer.merge(
        answered.pipe(Layer.provide(inPage(app))),
        TabRpcs.toLayer({
          held: () => Effect.void,
          page: () => Stream.never,
          ping: () => Effect.void,
          refused: ({ why }) => Ref.set(told, why),
        }),
      ),
    );
    return yield* Ref.get(told);
  });

describe('a DevTools Server with a token', () => {
  it('refuses a dial with no token or the wrong one, before the upgrade', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port, { token: TOKEN });
        expect((yield* asked(port, '')).status).toBe(403);
        expect((yield* asked(port, '&token=wrong')).status).toBe(403);
        expect(
          (yield* asked(port, '', { authorization: 'Bearer wrong' })).status,
        ).toBe(403);
      }),
    ));

  it('lets the right token through, in the query or as a Bearer header', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port, { token: TOKEN });
        expect((yield* asked(port, `&token=${TOKEN}`)).status).toBe(426);
        expect(
          (yield* asked(port, '', { authorization: `Bearer ${TOKEN}` })).status,
        ).toBe(426);
      }),
    ));

  it('takes a page that dials with the token', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port, { token: TOKEN });
        const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
        const { app } = yield* started;
        const stop = connect({
          url: `ws://127.0.0.1:${port}`,
          name: 'diary',
          token: TOKEN,
        })(app);
        yield* Effect.addFinalizer(() => Effect.sync(stop));
        expect(yield* namesOnceThere(sessions, 1)).toEqual(['diary']);
      }),
    ));
});

describe('a DevTools Server that runs no code in pages', () => {
  it('answers evaluate with a refusal', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port, { evaluate: false });
        const origin = `http://127.0.0.1:${port}`;
        const sessions = yield* dialSessions(origin);
        const { app } = yield* started;
        const stop = connect({
          url: `ws://127.0.0.1:${port}`,
          name: 'diary',
        })(app);
        yield* Effect.addFinalizer(() => Effect.sync(stop));
        yield* namesOnceThere(sessions, 1);
        const session = Context.get(
          yield* Layer.build(remoteKabukiSessionLayer(origin, 'diary')),
          KabukiSession,
        );
        expect(yield* session.evaluate({ code: '1 + 1' })).toEqual({
          error: {
            message:
              'This DevTools Server runs no code in pages (--no-evaluate).',
          },
        });
      }),
    ));
});

describe('a DevTools Server with no token', () => {
  it('takes a dial from a page on this computer, and from a Node process with no Origin', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port);
        for (const origin of [
          'http://localhost:5173',
          'https://127.0.0.1:8443',
          'http://[::1]:3000',
        ])
          expect((yield* asked(port, '', { origin })).status).toBe(426);
        expect((yield* asked(port, '')).status).toBe(426);
      }),
    ));

  it('refuses a page from anywhere else, and says how to let it in', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port);
        const refused = yield* asked(port, '', {
          origin: 'https://shop.example.com',
        });
        expect(refused.status).toBe(403);
        expect(refused.body).toContain('--origin https://shop.example.com');
        expect(
          (yield* asked(port, '', { origin: 'http://localhost.evil.test' }))
            .status,
        ).toBe(403);
      }),
    ));

  it('takes the origins it is told of, a wildcard standing for any subdomain', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port, {
          pageOrigins: [
            'https://*.kishore.computer',
            'https://shop.example.com',
          ],
        });
        for (const origin of [
          'https://shop.example.com',
          'https://notes.kishore.computer',
          'https://a.b.kishore.computer',
        ])
          expect((yield* asked(port, '', { origin })).status).toBe(426);
        for (const origin of [
          'https://kishore.computer',
          'http://notes.kishore.computer',
          'https://notes.kishore.computer.evil.test',
        ])
          expect((yield* asked(port, '', { origin })).status).toBe(403);
      }),
    ));
});

describe('a page whose DevTools speaks another protocol', () => {
  it('is told why it is refused, older or newer, and DevTools lists no Session for it', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port);
        const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
        for (const [protocol, why] of [
          [PROTOCOL - 1, 'PageOlder'],
          [PROTOCOL + 1, 'PageNewer'],
        ] as const) {
          const refused = yield* refusedAt(port, protocol);
          expect(refused).toBe(why);
        }
        expect(yield* sessions.list()).toEqual([]);
      }),
    ));
});
