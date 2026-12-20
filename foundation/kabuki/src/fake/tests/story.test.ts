import { Cause, Effect, Exit } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '../index.ts';
import { Account, Uploads, mounted } from './story-actors.ts';

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const ending = async (effect: Effect.Effect<unknown, never, Scope.Scope>) => {
  const exit = await Effect.runPromiseExit(Effect.scoped(effect));
  if (Exit.isSuccess(exit)) return undefined;
  const [error] = Cause.prettyErrors(exit.cause);
  return error?.message;
};

describe('Story.make', () => {
  it('mounts the Actor with its Input and Props, its Children placed', () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, mounted);
        expect(s.state).toEqual({ _tag: 'Idle' });
        expect(s.model).toEqual({
          email: 'ada@kestack.dev',
          computers: ['Mac', 'PC'],
          notices: 0,
        });
        expect(s.current.props).toEqual({ verified: true });
        expect(s.children).toEqual({
          computers: [
            { key: 'Mac', input: { name: 'Mac' }, props: { locked: false } },
            { key: 'PC', input: { name: 'PC' }, props: { locked: false } },
          ],
          profile: { input: undefined, props: undefined },
        });
        expect(s.running).toEqual([]);
      }),
    ));

  it('runs Updates, wants Workers and asks for Commands, never running them', () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, mounted);
        s.send({ _tag: 'RemoveAsked', name: 'Mac' }).expectRunning('remove');
        expect(s.state).toEqual({ _tag: 'Removing', name: 'Mac' });
        expect(s.running).toEqual([{ kind: 'worker', name: 'remove' }]);
        s.resolve('remove', { _tag: 'Removed', name: 'Mac' });
        expect(s.state).toEqual({ _tag: 'Idle' });
        expect(s.model.computers).toEqual(['PC']);
        expect(s.running).toEqual([
          { kind: 'command', name: 'notify', args: { name: 'Mac' } },
        ]);
        s.resolve('notify', { _tag: 'Noticed' });
        expect(s.model.notices).toBe(1);
        expect(s.running).toEqual([]);
      }),
    ));

  it('ignores a Message with no rule in the State now', () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, mounted);
        const before = s.snapshot;
        s.send({ _tag: 'Removed', name: 'Mac' });
        expect(s.snapshot).toBe(before);
      }),
    ));

  it('hands new Props, which the Update and the Children read', () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, mounted);
        s.props({ verified: false });
        expect(s.current.props).toEqual({ verified: false });
        expect(s.children.computers?.[0]?.props).toEqual({ locked: true });
        s.send({ _tag: 'RemoveAsked', name: 'Mac' });
        expect(s.state).toEqual({ _tag: 'Idle' });
      }),
    ));

  it("speaks for a Child: its Emit becomes the Actor's Message through the slot", () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, mounted);
        s.childEmit('computers', 'PC', { _tag: 'RemoveClicked' });
        expect(s.state).toEqual({ _tag: 'Removing', name: 'PC' });
        s.childEmit('profile', { _tag: 'SignOutClicked' }).emitted({
          _tag: 'SignedOut',
        });
        expect(() =>
          s.childEmit('computers', 'Phone', { _tag: 'RemoveClicked' }),
        ).toThrow(/no Child is at computers with the key Phone/);
        expect(() => s.childEmit('computers', 'PC', { _tag: 'Waved' })).toThrow(
          /Account does not hear Waved from computers/,
        );
        expect(() =>
          s.childEmit('computers', 'PC', { _tag: 'Nope' } as never),
        ).toThrow(/does not match/);
        s.expectRunning('remove');
      }),
    ));

  it('throws on the step that broke: a Message its Schema refuses, an Update that throws, a step before an Emit is acknowledged', () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, mounted);
        expect(() => s.send({ _tag: 'Nope' } as never)).toThrow(
          /send\(\{ _tag: 'Nope' \}\)/,
        );
        expect(() => s.send({ _tag: 'Broke' })).toThrow(/it broke/);
        expect(() => s.resolve('remove', { _tag: 'Noticed' })).toThrow(
          /remove is not running; running: nothing/,
        );
        expect(() => s.expectRunning('remove')).toThrow(/is not running/);
        s.send({ _tag: 'SignOutAsked' });
        expect(() => s.send({ _tag: 'Noticed' })).toThrow(
          /acknowledge the Emit \{ _tag: 'SignedOut' \} with `emitted` first/,
        );
        expect(() => s.emitted({ _tag: 'Other' } as never)).toThrow(
          /the oldest Emit is \{ _tag: 'SignedOut' \}/,
        );
        s.emitted({ _tag: 'SignedOut' });
        expect(() => s.emitted({ _tag: 'SignedOut' })).toThrow(
          /nothing was Emitted/,
        );
      }),
    ));

  it('fails at the end on an Emit not acknowledged', async () => {
    expect(
      await ending(
        Effect.gen(function* () {
          const s = yield* Story.make(Account, mounted);
          s.send({ _tag: 'SignOutAsked' });
        }),
      ),
    ).toMatch(
      /at the end, the Emit \{ _tag: 'SignedOut' \} was not acknowledged with `emitted`/,
    );
  });

  it('fails at the end on a Command neither resolved nor acknowledged', async () => {
    const removed = Effect.gen(function* () {
      const s = yield* Story.make(Account, mounted);
      s.send({ _tag: 'RemoveAsked', name: 'Mac' }).resolve('remove', {
        _tag: 'Removed',
        name: 'Mac',
      });
      return s;
    });
    expect(await ending(removed)).toMatch(
      /the Command notify \{ name: 'Mac' \} was neither resolved nor acknowledged with `expectRunning`/,
    );
    expect(
      await ending(Effect.map(removed, (s) => void s.expectRunning('notify'))),
    ).toBeUndefined();
    expect(
      await ending(Effect.map(removed, (s) => void s.resolve('notify'))),
    ).toBeUndefined();
  });

  it('acknowledges each Command of one name in turn', async () => {
    expect(
      await ending(
        Effect.gen(function* () {
          const s = yield* Story.make(Account, mounted);
          for (const name of ['Mac', 'PC'] as const)
            s.send({ _tag: 'RemoveAsked', name }).resolve('remove', {
              _tag: 'Removed',
              name,
            });
          s.expectRunning('notify').expectRunning('notify');
        }),
      ),
    ).toBeUndefined();
  });

  it('resolves a Worker of `each` by its key', () =>
    run(
      Effect.gen(function* () {
        const s = yield* Story.make(Uploads, {});
        expect(s.running).toEqual([
          { kind: 'worker', name: 'upload', key: '1' },
          { kind: 'worker', name: 'upload', key: '2' },
        ]);
        s.resolve('upload', '2', { _tag: 'Done', id: '2' });
        expect(s.running).toEqual([
          { kind: 'worker', name: 'upload', key: '1' },
        ]);
        expect(() =>
          s.resolve('upload', '2', { _tag: 'Done', id: '2' }),
        ).toThrow(/upload is not running/);
      }),
    ));

  it('skips the end check when the test already failed', async () => {
    expect(
      await ending(
        Effect.gen(function* () {
          const s = yield* Story.make(Account, mounted);
          s.send({ _tag: 'SignOutAsked' });
          yield* Effect.die(new Error('the test failed'));
        }),
      ),
    ).toBe('the test failed');
  });

  it('Story.start has no end check', () => {
    const s = Story.start(Account, mounted).send({ _tag: 'SignOutAsked' });
    expect(s.state).toEqual({ _tag: 'Idle' });
  });
});
