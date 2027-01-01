import { Effect, Fiber, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import { FakeWorld } from '@kestack/kabuki/fake';
import { accounts } from '../fake/index.ts';

describe('fake', () => {
  const world = FakeWorld.make([accounts]);
  const press = (control: string, payload: object = {}) =>
    world.control('accounts', control, payload);
  const CLAUDE = { provider: 'claude', home: 'claude' };
  const played = <A, E>(work: Effect.Effect<A, E, Accounts>) =>
    Effect.runPromise(Effect.provide(work, world.layer));

  it('holds a check until it lets it end', () =>
    played(
      Effect.gen(function* () {
        const { status } = yield* Accounts;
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
        const { signIn, limits, status } = yield* Accounts;
        yield* press('SignOut', { account: 'claude' });
        expect(yield* limits(CLAUDE)).toBeNull();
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
        expect((yield* limits(CLAUDE))?.windows).toHaveLength(2);
      }).pipe(Effect.scoped),
    ));

  it('holds a link until it lets it go', () =>
    played(
      Effect.gen(function* () {
        const { signIn } = yield* Accounts;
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
        const live = yield* (yield* Accounts).open(CLAUDE);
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
        yield* press('TakeClaudeCodeAway');
        expect(
          yield* Effect.flip(live.start({ cwd: '/', prompt: 'Hello' })),
        ).toMatchObject({ _tag: 'Failed' });
      }).pipe(Effect.scoped),
    ));

  it('answers as it was told to, one prompt after the other', () =>
    played(
      Effect.gen(function* () {
        const live = yield* (yield* Accounts).open(CLAUDE);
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
          parts: [{ says: 'one two three four' }],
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
