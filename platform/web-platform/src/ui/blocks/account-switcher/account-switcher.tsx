import {
  Context,
  Effect,
  Layer,
  Queue,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import type { ActorType, SelfOf } from '@kestack/kabuki/types';
import type { ViewOf } from '@kestack/kabuki/react/types';
import { Accounts } from '@kestack/auth-toolkit/client';

import { AccountList } from './list.tsx';
import { AccountMenu, Remembered, SignInButton, Slot } from './menu.tsx';
import {
  Model,
  SWITCH_DELAY,
  SWITCH_MINIMUM,
  Shown,
  changed,
  current,
  fromAccounts,
  idle,
  switchDone,
} from './model.ts';

type Current = ReturnType<typeof current>;

/** What a page may ask for, as the Messages it becomes. */
type Request =
  | { readonly _tag: 'SignIn' }
  | { readonly _tag: 'SwitchTo'; readonly id: string }
  | { readonly _tag: 'SignOut' }
  | { readonly _tag: 'SignOutAll' };

/** Between the root page's Provides and the Account Switcher under it: what it shows, and what pages ask of it. */
class Link extends Context.Service<
  Link,
  {
    readonly shown: SubscriptionRef.SubscriptionRef<Current>;
    readonly asked: Queue.Queue<Request>;
  }
>()('@kestack/web-platform/ui/blocks/account-switcher/Link') {}

/**
 * Who is signed in to the app, for any page under the root.
 *
 * `state` is the current one, then each change. `switching` is the Account
 * a switch on screen makes active, set only once the switch shows, while
 * `account` stays the one before until it ends. The rest are Requests to
 * the Account Switcher.
 */
export class CurrentAccount extends Context.Service<
  CurrentAccount,
  {
    readonly state: Stream.Stream<Current>;
    readonly current: Effect.Effect<Current>;
    readonly signIn: Effect.Effect<void>;
    readonly switchTo: (id: string) => Effect.Effect<void>;
    readonly signOut: Effect.Effect<void>;
    readonly signOutAll: Effect.Effect<void>;
  }
>()('@kestack/web-platform/CurrentAccount') {
  static readonly layer: Layer.Layer<CurrentAccount | Link> =
    Layer.effectContext(
      Effect.gen(function* () {
        const shown = yield* SubscriptionRef.make<Current>({
          account: { _tag: 'Checking', last: null },
          switching: null,
        });
        const asked = yield* Queue.unbounded<Request>();
        const ask = (request: Request) =>
          Effect.asVoid(Queue.offer(asked, request));
        return Context.make(Link, { shown, asked }).pipe(
          Context.add(CurrentAccount, {
            state: SubscriptionRef.changes(shown),
            current: SubscriptionRef.get(shown),
            signIn: ask({ _tag: 'SignIn' }),
            switchTo: (id) => ask({ _tag: 'SwitchTo', id }),
            signOut: ask({ _tag: 'SignOut' }),
            signOutAll: ask({ _tag: 'SignOutAll' }),
          }),
        );
      }),
    );
  /** What `CurrentAccount.layer` builds, as the root page that Provides it names them: `provides: { capabilities: CurrentAccount.capabilities, layer: () => CurrentAccount.layer }`. */
  static readonly capabilities: readonly [typeof CurrentAccount, typeof Link] =
    [CurrentAccount, Link];
}

const settle =
  (what: string) =>
  <E extends { readonly message: string }>(action: Effect.Effect<void, E>) =>
    action.pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'Failed' as const,
          message: `${what} ${error.message}`,
        }),
      ),
    );

const signIn = Command.make('signIn', {
  run: () =>
    Effect.flatMap(Accounts, (a) =>
      settle("Couldn't sign in.")(a.signIn({ provider: 'google' })),
    ),
});

const switchTo = Command.make('switchTo', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(Accounts, (a) =>
      settle("Couldn't switch accounts.")(a.switchTo(id)),
    ),
});

const signOut = Command.make('signOut', {
  run: () =>
    Effect.flatMap(Accounts, (a) => settle("Couldn't sign out.")(a.signOut())),
});

const signOutAll = Command.make('signOutAll', {
  run: () =>
    Effect.flatMap(Accounts, (a) =>
      settle("Couldn't sign out of all accounts.")(a.signOutAll),
    ),
});

const Input = Schema.Struct({
  maxAccounts: Schema.Number,
});

const Message = {
  SignIn: Schema.Struct({}).annotate({
    description:
      "Signs one more Account in, as Sign in or the menu's Add another account does; refused while another action is under way (model.busy).",
  }),
  SwitchTo: Schema.Struct({ id: Schema.String }).annotate({
    description:
      'Makes another Account signed in here the active one, by its id from model.account.accounts, as choosing it in the menu does.',
  }),
  SignOut: Schema.Struct({}).annotate({
    description:
      "Signs the active Account out of this browser, as the menu's Sign out does.",
  }),
  SignOutAll: Schema.Struct({}).annotate({
    description:
      "Signs every Account out of this browser, as the menu's Sign out of all accounts does.",
  }),
  Changed: {
    account: Shown,
    /** The Account a switch under way makes active. */
    switchingTo: Schema.NullOr(Schema.String),
  },
  SwitchShown: {},
  SwitchDone: {},
  Settled: {},
  Failed: { message: Schema.String },
};

const AccountSwitcher = Actor.define('AccountSwitcher', {
  requires: [Accounts, Link],
  input: Input,
  model: Model,
  message: Message,
});

/** The Messages it takes, as `send` takes them. */
type Message = Parameters<SelfOf<typeof AccountSwitcher>['send']>[0];

export const AccountSwitcherLive: ActorType<
  'AccountSwitcher',
  typeof Input.Type,
  void,
  typeof Model.Type,
  { readonly _tag: 'Single' },
  Message,
  { readonly Single: {} },
  Accounts | Link
> = AccountSwitcher.build({
  init: ({ maxAccounts }) => ({
    model: {
      account: { _tag: 'Checking', last: null },
      switching: null,
      busy: null,
      failed: null,
      maxAccounts,
    },
  }),
  workers: {
    accounts: {
      run: (self) =>
        Effect.flatMap(Accounts, ({ state }) =>
          Stream.runForEach(state, (now) =>
            self.send({ _tag: 'Changed', ...fromAccounts(now) }),
          ),
        ),
    },
    publish: {
      run: (self) =>
        Effect.flatMap(Link, ({ shown }) =>
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(({ model }) => current(model)),
            Stream.changes,
            Stream.runForEach((now) => SubscriptionRef.set(shown, now)),
          ),
        ),
    },
    requests: {
      run: (self) =>
        Effect.flatMap(Link, ({ asked }) =>
          Stream.runForEach(Stream.fromQueue(asked), self.send),
        ),
    },
    showSwitch: {
      while: ({ model }) =>
        model.switching !== null &&
        model.switching.shownAt === null &&
        model.switching.next === null,
      run: (self) =>
        Effect.gen(function* () {
          const since = (yield* self.get).model.switching?.since ?? 0;
          yield* Effect.sleep(
            Math.max(0, since + SWITCH_DELAY - (yield* self.now)),
          );
          yield* self.send({ _tag: 'SwitchShown' });
        }),
    },
    endSwitch: {
      while: ({ model }) => model.switching?.next != null,
      run: (self) =>
        Effect.gen(function* () {
          const shownAt = (yield* self.get).model.switching?.shownAt ?? 0;
          yield* Effect.sleep(
            Math.max(0, shownAt + SWITCH_MINIMUM - (yield* self.now)),
          );
          yield* self.send({ _tag: 'SwitchDone' });
        }),
    },
  },
  on: {
    SignIn: (_, { model }) =>
      idle(model)
        ? { model: { ...model, failed: null }, command: signIn() }
        : {},
    SwitchTo: ({ id }, { model, at }) =>
      idle(model) &&
      model.account._tag === 'SignedIn' &&
      model.account.active.id !== id &&
      model.account.accounts.some((each) => each.id === id)
        ? {
            model: {
              ...model,
              busy: id,
              failed: null,
              switching: { id, since: at, shownAt: null, next: null },
            },
            command: switchTo({ id }),
          }
        : {},
    SignOut: (_, { model }) =>
      idle(model) && model.account._tag === 'SignedIn'
        ? {
            model: { ...model, busy: model.account.active.id, failed: null },
            command: signOut(),
          }
        : {},
    SignOutAll: (_, { model }) =>
      idle(model) && model.account._tag === 'SignedIn'
        ? {
            model: { ...model, busy: 'all', failed: null },
            command: signOutAll(),
          }
        : {},
    Changed: (now, { model, at }) => ({ model: changed(model, now, at) }),
    SwitchShown: (_, { model, at }) =>
      model.switching
        ? {
            model: { ...model, switching: { ...model.switching, shownAt: at } },
          }
        : {},
    SwitchDone: (_, { model }) => ({ model: switchDone(model) }),
    Settled: (_, { model }) =>
      model.switching === null ? { model: { ...model, busy: null } } : {},
    Failed: ({ message }, { model }) => ({
      model: { ...model, busy: null, switching: null, failed: message },
    }),
  },
});

/**
 * The slot at the top right of the header, with the Account menu in it.
 *
 * It shows "Sign in" when signed out and, while checking, the avatar of
 * the Account last seen here. A server draws it checking; the browser
 * fills it in.
 */
export const AccountSwitcherView: ViewOf<typeof AccountSwitcherLive> =
  View.make(AccountSwitcherLive, ({ root, model, send }) => {
    const { account, switching } = model;
    return (
      <Slot {...root} wide={account._tag === 'SignedOut'}>
        {account._tag === 'SignedOut' ? (
          <SignInButton onClick={() => send({ _tag: 'SignIn' })} />
        ) : account._tag === 'SignedIn' ? (
          <AccountMenu
            active={account.active}
            accounts={account.accounts}
            maxAccounts={model.maxAccounts}
            busy={model.busy}
            switching={
              switching && {
                id: switching.id,
                shown: switching.shownAt !== null,
              }
            }
            failed={model.failed}
            onSwitch={(id) => send({ _tag: 'SwitchTo', id })}
            onAdd={() => send({ _tag: 'SignIn' })}
            onSignOut={() => send({ _tag: 'SignOut' })}
            onSignOutAll={() => send({ _tag: 'SignOutAll' })}
          />
        ) : account.last ? (
          <Remembered account={account.last} />
        ) : (
          <span role="status" className="sr-only">
            Checking who is signed in
          </span>
        )}
      </Slot>
    );
  });

/**
 * The Account at the foot of a rail or sidebar, its menu opening beside it.
 *
 * It draws nothing when signed out: an app that has a rail draws its own
 * sign-in in its place.
 */
export const AccountSwitcherRail: ViewOf<typeof AccountSwitcherLive> =
  View.make(AccountSwitcherLive, ({ root, model, send }) => {
    const { account, switching } = model;
    return (
      <div {...root} className="grid size-11 shrink-0 place-items-center">
        {account._tag === 'SignedIn' ? (
          <AccountMenu
            opens="beside"
            active={account.active}
            accounts={account.accounts}
            maxAccounts={model.maxAccounts}
            busy={model.busy}
            switching={
              switching && {
                id: switching.id,
                shown: switching.shownAt !== null,
              }
            }
            failed={model.failed}
            onSwitch={(id) => send({ _tag: 'SwitchTo', id })}
            onAdd={() => send({ _tag: 'SignIn' })}
            onSignOut={() => send({ _tag: 'SignOut' })}
            onSignOutAll={() => send({ _tag: 'SignOutAll' })}
          />
        ) : account._tag === 'Checking' && account.last ? (
          <Remembered account={account.last} />
        ) : null}
      </div>
    );
  });

/**
 * The Account menu as a list, for a sheet such as a Drawer.
 *
 * It has the same Accounts and actions as the header's menu, from the
 * same Instance, and draws nothing unless signed in.
 */
export const AccountSwitcherList: ViewOf<typeof AccountSwitcherLive> =
  View.make(AccountSwitcherLive, ({ model, send }) => {
    const { account, switching } = model;
    if (account._tag !== 'SignedIn') return null;
    return (
      <div className="px-4 pt-1 pb-4">
        <h2 className="px-1 pb-3 text-bar">Accounts</h2>
        <AccountList
          active={account.active}
          accounts={account.accounts}
          maxAccounts={model.maxAccounts}
          busy={model.busy}
          switching={
            switching && {
              id: switching.id,
              shown: switching.shownAt !== null,
            }
          }
          failed={model.failed}
          onSwitch={(id) => send({ _tag: 'SwitchTo', id })}
          onAdd={() => send({ _tag: 'SignIn' })}
          onSignOut={() => send({ _tag: 'SignOut' })}
          onSignOutAll={() => send({ _tag: 'SignOutAll' })}
        />
      </div>
    );
  });
