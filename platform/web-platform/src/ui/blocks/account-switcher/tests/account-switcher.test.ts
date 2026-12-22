import {
  Deferred,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import { Actor, Command, Runtime } from '@kestack/kabuki';
import type { Instance } from '@kestack/kabuki/types';
import {
  type Account,
  Accounts,
  AccountsState,
  AuthWorkerUnavailable,
} from '@kestack/auth-toolkit/client';
import { describe, expect, it } from 'vitest';
import { AccountSwitcherLive, CurrentAccount } from '../index.ts';

const ada: Account = {
  id: 'ada',
  email: 'ada@x.com',
  name: 'Ada',
  image: null,
};
const bob: Account = {
  id: 'bob',
  email: 'bob@x.com',
  name: 'Bob',
  image: null,
};
const both = AccountsState.SignedIn({ active: ada, accounts: [ada, bob] });

const fakeAccounts = Effect.gen(function* () {
  const ref = yield* SubscriptionRef.make<AccountsState>(both);
  let answer = yield* Deferred.make<boolean>();
  const held = (before: AccountsState, after: AccountsState) =>
    Effect.gen(function* () {
      if (!(yield* Deferred.await(answer))) {
        yield* SubscriptionRef.set(ref, before);
        return yield* new AuthWorkerUnavailable({
          url: 'https://auth.test',
          kind: 'unreachable',
        });
      }
      yield* SubscriptionRef.set(ref, after);
    });
  const asked: Array<string> = [];
  const accounts = Accounts.of({
    state: SubscriptionRef.changes(ref),
    current: SubscriptionRef.get(ref),
    check: SubscriptionRef.get(ref),
    signIn: (options) =>
      Effect.sync(() => void asked.push(`signIn ${options?.provider}`)),
    signOut: () =>
      Effect.gen(function* () {
        asked.push('signOut');
        yield* held(
          yield* SubscriptionRef.get(ref),
          AccountsState.SignedIn({ active: bob, accounts: [bob] }),
        );
      }),
    signOutAll: Effect.gen(function* () {
      asked.push('signOutAll');
      yield* held(
        yield* SubscriptionRef.get(ref),
        AccountsState.SignedOut({ accounts: [] }),
      );
    }),
    switchTo: (userId) =>
      Effect.gen(function* () {
        asked.push(`switchTo ${userId}`);
        const to = userId === bob.id ? bob : ada;
        yield* SubscriptionRef.set(
          ref,
          AccountsState.SignedIn({
            active: ada,
            accounts: [ada, bob],
            switchingTo: to,
          }),
        );
        yield* held(
          both,
          AccountsState.SignedIn({ active: to, accounts: [ada, bob] }),
        );
      }),
  });
  return {
    layer: Layer.succeed(Accounts, accounts),
    asked,
    answer: (ok: boolean) =>
      Effect.gen(function* () {
        yield* Deferred.succeed(answer, ok);
        answer = yield* Deferred.make<boolean>();
      }),
  };
});

const Page = Actor.define('Page', {
  requires: [CurrentAccount],
  model: Schema.Struct({ seen: Schema.Array(Schema.String) }),
  message: Schema.TaggedUnion({
    Seen: { what: Schema.String },
    Ask: { id: Schema.String },
  }),
});

const ask = Command.make('ask', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) => Effect.flatMap(CurrentAccount, (a) => a.switchTo(id)),
});

const PageLive = Page.build({
  init: () => ({ model: { seen: [] } }),
  workers: {
    follow: {
      run: (self) =>
        Effect.flatMap(CurrentAccount, ({ state }) =>
          Stream.runForEach(state, ({ account, switching }) =>
            self.send({
              _tag: 'Seen',
              what: `${account._tag === 'SignedIn' ? account.active.id : account._tag}${switching ? ` > ${switching.id}` : ''}`,
            }),
          ),
        ),
    },
  },
  on: {
    Seen: ({ what }, { model }) => ({
      model: { seen: [...model.seen, what] },
    }),
    Ask: ({ id }) => ({ command: ask({ id }) }),
  },
});

const Root = Actor.define('Root', {}).build({
  provides: {
    capabilities: CurrentAccount.capabilities,
    layer: () => CurrentAccount.layer,
  },
  children: {
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
    page: Actor.child(PageLive),
  },
});

const wait = (ms: number) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));
const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const walk = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(walk),
  ),
];
const find = (app: Runtime, actor: string) =>
  walk(app.snapshot.root).find((each) => each.actor === actor)!;

type Model = {
  readonly account: { readonly _tag: string; readonly active?: Account };
  readonly switching: {
    readonly id: string;
    readonly shownAt: number | null;
  } | null;
  readonly busy: string | null;
  readonly failed: string | null;
};
const model = (app: Runtime) => find(app, 'AccountSwitcher').model as Model;
const active = (app: Runtime) => {
  const { account } = model(app);
  return account.active?.id ?? account._tag;
};
const seen = (app: Runtime) =>
  (find(app, 'Page').model as { seen: ReadonlyArray<string> }).seen;

const opened = Effect.gen(function* () {
  const accounts = yield* fakeAccounts;
  const app = yield* Runtime.scoped(Root, { layer: accounts.layer });
  yield* wait(20);
  const send = (message: { readonly _tag: string; readonly id?: string }) =>
    app.at(find(app, 'AccountSwitcher').path)?.send(message as never);
  return { app, send, ...accounts };
});

describe('an Account Switch', () => {
  it('shows after the delay, then swaps in the new Account after the minimum', () =>
    run(
      Effect.gen(function* () {
        const { app, send, answer } = yield* opened;
        expect(active(app)).toBe('ada');
        send({ _tag: 'SwitchTo', id: 'bob' });
        yield* wait(50);
        expect(model(app).switching).toMatchObject({
          id: 'bob',
          shownAt: null,
        });
        expect(seen(app).at(-1)).toBe('ada');
        yield* wait(150);
        expect(model(app).switching?.shownAt).not.toBeNull();
        expect(seen(app).at(-1)).toBe('ada > bob');
        yield* answer(true);
        yield* wait(50);
        expect(active(app)).toBe('ada');
        yield* wait(350);
        expect(model(app).switching).toBeNull();
        expect(model(app).busy).toBeNull();
        expect(active(app)).toBe('bob');
        expect(seen(app).at(-1)).toBe('bob');
      }),
    ));

  it('a quick one never shows', () =>
    run(
      Effect.gen(function* () {
        const { app, send, answer } = yield* opened;
        send({ _tag: 'SwitchTo', id: 'bob' });
        yield* wait(20);
        yield* answer(true);
        yield* wait(20);
        expect(model(app).switching).toBeNull();
        expect(active(app)).toBe('bob');
        expect(seen(app)).not.toContain('ada > bob');
      }),
    ));

  it('one that fails keeps the Account, and says why', () =>
    run(
      Effect.gen(function* () {
        const { app, send, answer } = yield* opened;
        send({ _tag: 'SwitchTo', id: 'bob' });
        yield* wait(20);
        yield* answer(false);
        yield* wait(20);
        expect(model(app).switching).toBeNull();
        expect(model(app).busy).toBeNull();
        expect(active(app)).toBe('ada');
        expect(model(app).failed).toMatch(
          /^Couldn't switch accounts\. .*https:\/\/auth\.test/,
        );
      }),
    ));
});

describe('one action at a time', () => {
  it('refuses another while a sign-out is under way, then frees up', () =>
    run(
      Effect.gen(function* () {
        const { app, send, answer, asked } = yield* opened;
        send({ _tag: 'SignOut' });
        yield* wait(20);
        expect(model(app).busy).toBe('ada');
        send({ _tag: 'SwitchTo', id: 'bob' });
        send({ _tag: 'SignOutAll' });
        send({ _tag: 'SignIn' });
        yield* wait(20);
        expect(asked).toEqual(['signOut']);
        yield* answer(true);
        yield* wait(20);
        expect(model(app).busy).toBeNull();
        expect(active(app)).toBe('bob');
      }),
    ));

  it('adds an Account through Google at once, with no Login Screen', () =>
    run(
      Effect.gen(function* () {
        const { send, asked } = yield* opened;
        send({ _tag: 'SignIn' });
        yield* wait(20);
        expect(asked).toEqual(['signIn google']);
      }),
    ));

  it('switches only to another signed-in Account', () =>
    run(
      Effect.gen(function* () {
        const { app, send, asked } = yield* opened;
        send({ _tag: 'SwitchTo', id: 'ada' });
        send({ _tag: 'SwitchTo', id: 'eve' });
        yield* wait(20);
        expect(asked).toEqual([]);
        expect(model(app).busy).toBeNull();
      }),
    ));
});

describe('CurrentAccount', () => {
  it("a page's Request reaches the Account Switcher as its own Message", () =>
    run(
      Effect.gen(function* () {
        const { app, asked } = yield* opened;
        app.at(find(app, 'Page').path)?.send({
          _tag: 'Ask',
          id: 'bob',
        } as never);
        yield* wait(20);
        expect(asked).toEqual(['switchTo bob']);
        expect(model(app).switching?.id).toBe('bob');
      }),
    ));
});
