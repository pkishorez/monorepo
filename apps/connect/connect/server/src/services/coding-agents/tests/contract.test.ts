import { Effect, Fiber, Option, Stream } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { CodingAgents } from '../contract/index.ts';
import { codingAgents } from '../fake/index.ts';
import { nodeCodingAgentsLayer } from '../real/index.ts';

const using = <A, E>(
  layer: Layer.Layer<CodingAgents>,
  use: (agents: CodingAgents['Service']) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(CodingAgents, use).pipe(Effect.provide(layer)),
  );

const keepsTheContract = (layer: Layer.Layer<CodingAgents>) => {
  it('knows the usual homes, in the home folder of the User', () =>
    using(layer, ({ homes, userHome }) =>
      Effect.sync(() => {
        expect(Object.keys(homes)).toEqual(['Claude', 'Codex', 'Antigravity']);
        expect(userHome.startsWith('/')).toBe(true);
      }),
    ));

  it('finds no agent in a folder no agent used', () =>
    using(layer, ({ locate, userHome }) =>
      Effect.gen(function* () {
        expect(yield* locate('/gone')).toBeNull();
        expect(yield* locate(userHome)).toBeNull();
      }),
    ));
};

describe('real', () => keepsTheContract(nodeCodingAgentsLayer));

describe('fake', () => {
  const world = FakeWorld.make([codingAgents]);
  const press = (control: string, payload: object = {}) =>
    world.control('codingAgents', control, payload);
  const CLAUDE = { kind: 'Claude', home: '/Users/ada/.claude' } as const;
  const played = <A, E>(work: Effect.Effect<A, E, CodingAgents>) =>
    Effect.runPromise(Effect.provide(work, world.layer));

  keepsTheContract(world.layer);

  it('holds a check until it lets it end', () =>
    played(
      Effect.gen(function* () {
        const { status } = yield* CodingAgents;
        yield* press('HoldChecks');
        const checking = yield* Effect.forkChild(status(CLAUDE));
        expect(
          yield* Effect.timeoutOption(Fiber.join(checking), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetChecksEnd');
        yield* status(CLAUDE);
      }),
    ));

  it('signs in with a code, refuses a wrong one, and tells the usage only then', () =>
    played(
      Effect.gen(function* () {
        const { signIn, usage, status } = yield* CodingAgents;
        yield* press('SignOut', { home: CLAUDE.home });
        expect(yield* usage(CLAUDE)).toBeNull();
        yield* press('RefuseCodes');
        const wrong = yield* signIn(CLAUDE);
        yield* wrong.giveCode('no');
        expect(yield* Effect.flip(wrong.ended)).toMatchObject({
          _tag: 'NotSignedIn',
        });
        yield* press('AcceptCodes');
        const right = yield* signIn(CLAUDE);
        yield* right.giveCode('yes');
        yield* right.ended;
        expect((yield* status(CLAUDE))._tag).toBe('Ready');
        expect((yield* usage(CLAUDE))?.windows).toHaveLength(2);
      }).pipe(Effect.scoped),
    ));

  it('holds a link until it lets it go', () =>
    played(
      Effect.gen(function* () {
        const { signIn } = yield* CodingAgents;
        yield* press('HoldSignIns');
        const starting = yield* Effect.forkChild(signIn(CLAUDE));
        expect(
          yield* Effect.timeoutOption(Fiber.join(starting), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetSignInsStart');
        yield* signIn(CLAUDE);
      }).pipe(Effect.scoped),
    ));

  it('says back what it is told, asks first when told to, and says how it ends', () =>
    played(
      Effect.gen(function* () {
        const live = yield* (yield* CodingAgents).open(CLAUDE);
        const until = (type: string) =>
          live.events.pipe(
            Stream.map((event) =>
              event.type === 'record' ? event.data : { type: event.status },
            ),
            Stream.takeUntil((data) => data.type === type),
            Stream.runCollect,
          );
        yield* press('AskFirst');
        const { session } = yield* live.start({ cwd: '/', prompt: 'Hello' });
        const asked = (yield* until('asked')).find((data) => 'request' in data);
        if (asked === undefined || !('request' in asked))
          throw new Error('Nothing was asked');
        yield* live.respond(session, asked.request, null);
        expect(
          yield* Effect.flip(live.respond(session, asked.request, null)),
        ).toMatchObject({ _tag: 'NoRequest' });
        expect((yield* until('idle')).at(-2)).toMatchObject({
          type: 'ended',
          status: 'completed',
        });
        yield* press('HoldReplies');
        yield* live.send({ cwd: '/', prompt: 'Again', session });
        yield* until('text');
        yield* live.cancel(session);
        expect((yield* until('idle')).at(-2)).toMatchObject({
          type: 'ended',
          status: 'cancelled',
        });
        yield* live.close(session);
        yield* until('stopped');
        const next = yield* live.start({ cwd: '/', prompt: 'Fresh' });
        expect(next.session).not.toBe(session);
        yield* press('Uninstall', { home: CLAUDE.home });
        expect(
          yield* Effect.flip(live.start({ cwd: '/', prompt: 'Hello' })),
        ).toMatchObject({ _tag: 'Failed' });
      }).pipe(Effect.scoped),
    ));

  it('answers as it was told to, one prompt after the other', () =>
    played(
      Effect.gen(function* () {
        const live = yield* (yield* CodingAgents).open(CLAUDE);
        const answered = live.events.pipe(
          Stream.map((event) => (event.type === 'record' ? event.data : null)),
          Stream.takeUntil((data) => data?.type === 'ended'),
          Stream.runCollect,
          Effect.map((all) => ({
            said: all
              .map((data) => (data?.type === 'text' ? data.text : ''))
              .join(''),
            end: all.at(-1),
          })),
        );
        yield* press('Answer', {
          parts: [
            { runs: 'ls', prints: 'todos.db' },
            { says: 'one two three four', seconds: 0.1 },
          ],
        });
        yield* press('Answer', { parts: [{ says: 'Hm' }, { fails: 'Down' }] });
        const { session } = yield* live.start({ cwd: '/', prompt: 'Hello' });
        expect(yield* answered).toMatchObject({
          said: 'one two three four',
          end: { status: 'completed' },
        });
        yield* live.send({ cwd: '/', prompt: 'Again', session });
        expect(yield* answered).toMatchObject({
          said: 'Hm',
          end: { status: 'failed', error: 'Down' },
        });
      }).pipe(Effect.scoped),
    ));
});
