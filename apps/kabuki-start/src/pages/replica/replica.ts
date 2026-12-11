import { Effect, Schema, Stream } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { about } from '../shared/metadata/index.ts';
import { Caller, follow, show, shown, signedIn } from './accounts/index.ts';
import { PocketLive } from './pocket/index.ts';
import { Actor } from '@kestack/kabuki';

export const Replica = Page.define({
  path: '/replica',
  requires: [CurrentAccount],
  metadata: about(
    '/replica',
    'Replica',
    'Wallets kept on this device: they open at once, change at once, and sync while you are the active account.',
  ),
  model: Schema.Struct({
    caller: Caller,
    picked: Schema.NullOr(Schema.String),
  }),
  message: Schema.TaggedUnion({
    Changed: { caller: Caller },
    Show: { account: Schema.String },
  }),
});

export const ReplicaLive = Replica.build({
  init: () => ({
    model: { caller: { _tag: 'Checking' }, picked: null },
  }),
  workers: {
    account: {
      run: (self) =>
        Effect.flatMap(CurrentAccount, ({ state }) =>
          Stream.runForEach(state, (current) =>
            self.send({ _tag: 'Changed', caller: signedIn(current) }),
          ),
        ),
    },
  },
  children: {
    pocket: Actor.child(PocketLive, {
      while: ({ model }) => model.caller._tag === 'SignedIn',
      props: ({ model }) => ({
        account: shown(model) ?? '',
        writable:
          model.caller._tag === 'SignedIn' &&
          shown(model) === model.caller.active,
      }),
    }),
  },
  on: {
    Changed: ({ caller }, { model }) => ({
      model: { ...model, ...follow(model, caller) },
    }),
    Show: ({ account }, { model }) => ({
      model: { ...model, ...show(model, account) },
    }),
  },
});
