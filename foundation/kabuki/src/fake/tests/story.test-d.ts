import type { Effect, Scope } from 'effect';
import { expectTypeOf } from 'vitest';
import { Story } from '../index.ts';
import type { Explored, Steps } from '../types.ts';
import { Account, Door, mounted } from './story-actors.ts';

expectTypeOf(Story.make(Account, mounted)).toEqualTypeOf<
  Effect.Effect<Steps<typeof Account>, never, Scope.Scope>
>();
expectTypeOf(Story.start(Door)).toEqualTypeOf<Steps<typeof Door>>();
expectTypeOf(Story.explore(Door, {}, { depth: 1 })).toEqualTypeOf<Explored>();
expectTypeOf(Story.check(Door, {})).toEqualTypeOf<Effect.Effect<void>>();

// @ts-expect-error the Account needs its Input and Props
Story.start(Account);
// @ts-expect-error the Account's Props are a struct
Story.start(Account, { input: { email: 'a' }, props: { verified: 'yes' } });

const s = Story.start(Account, mounted);

expectTypeOf(s.state).toEqualTypeOf<
  | { readonly _tag: 'Idle' }
  | { readonly _tag: 'Removing'; readonly name: string }
>();
expectTypeOf(s.model.notices).toEqualTypeOf<number>();
expectTypeOf(s.current.props).toEqualTypeOf<{ readonly verified: boolean }>();
expectTypeOf(s.children.computers).toEqualTypeOf<
  | ReadonlyArray<
      {
        readonly key?: string;
        readonly input: { readonly name: string };
        readonly props: { readonly locked: boolean };
      } & { readonly key: string }
    >
  | undefined
>();
expectTypeOf(s.send({ _tag: 'RemoveAsked', name: 'Mac' })).toEqualTypeOf<
  Steps<typeof Account>
>();

s.resolve('remove', { _tag: 'Removed', name: 'Mac' }).resolve('notify');
s.resolve('remove', 'Mac', { _tag: 'Removed', name: 'Mac' });
s.props({ verified: false });
s.childEmit('computers', 'Mac', { _tag: 'RemoveClicked' });
s.childEmit('profile', { _tag: 'SignOutClicked' });
s.expectRunning('upload', 'a').emitted({ _tag: 'SignedOut' });

// @ts-expect-error the Account has no Message `Nope`
s.send({ _tag: 'Nope' });
// @ts-expect-error `RemoveAsked` needs its name
s.send({ _tag: 'RemoveAsked' });
// @ts-expect-error a Worker reports one of the Account's Messages
s.resolve('remove', { _tag: 'RemoveClicked' });
// @ts-expect-error with a key, a Worker reports a Message
s.resolve('remove', 'Mac');
// @ts-expect-error the Props are `{ verified }`
s.props({ locked: true });
// @ts-expect-error `computers` is an `each`: name the key
s.childEmit('computers', { _tag: 'RemoveClicked' });
// @ts-expect-error `profile` is one Child: it takes no key
s.childEmit('profile', 'me', { _tag: 'SignOutClicked' });
// @ts-expect-error a Computer does not Emit `SignOutClicked`
s.childEmit('computers', 'Mac', { _tag: 'SignOutClicked' });
// @ts-expect-error the Account has no Child `printer`
s.childEmit('printer', { _tag: 'SignOutClicked' });
// @ts-expect-error the Account Emits only `SignedOut`
s.emitted({ _tag: 'Removed' });

Story.explore(Account, mounted, {
  messages: (model) =>
    model.computers.map((name) => ({
      _tag: 'RemoveAsked',
      name,
    })),
  props: [{ verified: false }],
  workers: { remove: [{ _tag: 'Removed', name: 'Mac' }] },
  commands: { notify: [{ _tag: 'Noticed' }] },
  invariant: ({ state, model, props, running }) =>
    state._tag !== 'Removing' ||
    (props.verified &&
      model.computers.includes(state.name) &&
      running.length > 0),
  transition: ({ before, message, after }) =>
    message._tag !== 'Removed' || before._tag !== after._tag,
  depth: 2,
});

Story.explore(Account, mounted, {
  // @ts-expect-error a listed Message must be the Account's
  messages: [{ _tag: 'Nope' }],
  depth: 1,
});

Story.check(Account, mounted, {
  workers: { remove: (key) => [{ _tag: 'Removed', name: key ?? 'Mac' }] },
  commands: { notify: () => [{ _tag: 'Noticed' }] },
});
Story.explore(Account, mounted, {
  workers: { remove: (key) => [{ _tag: 'Removed', name: key ?? 'Mac' }] },
  commands: { notify: (args) => (args ? [{ _tag: 'Noticed' }] : []) },
  depth: 1,
});
Story.check(Account, mounted, {
  // @ts-expect-error a Worker reports one of the Account's Messages
  workers: { remove: () => [{ _tag: 'Nope' }] },
});
