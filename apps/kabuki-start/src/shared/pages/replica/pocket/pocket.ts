import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { PocketRpc } from '../../../../apis/pocket/index.ts';
import {
  CreateWallet,
  DeleteEntry,
  Pocket,
  Post,
  Transfer,
} from '../../../../replicas/pocket/index.ts';
import { Entries, Wallets } from './reads.ts';

const Write = Schema.TaggedUnion({
  CreateWallet: {
    account: Schema.String,
    id: Schema.String,
    name: Schema.String,
  },
  Post: {
    account: Schema.String,
    id: Schema.String,
    walletId: Schema.String,
    amount: Schema.Int,
    note: Schema.String,
  },
  Transfer: {
    account: Schema.String,
    id: Schema.String,
    from: Schema.String,
    to: Schema.String,
    amount: Schema.Int,
    note: Schema.String,
  },
  DeleteEntry: { account: Schema.String, id: Schema.String },
});

type Write = typeof Write.Type;

const atOf = (write: Write) =>
  write._tag === 'Post'
    ? write.walletId
    : write._tag === 'Transfer'
      ? write.from
      : write._tag === 'CreateWallet'
        ? 'new'
        : 'activity';

const Refused = Schema.Struct({
  account: Schema.String,
  at: Schema.String,
  reason: Schema.String,
});

const Watched = Schema.Struct({
  account: Schema.String,
  wallet: Schema.String,
});

const Model = Schema.Struct({
  writes: Schema.Array(Write),
  refused: Schema.Array(Refused),
  watching: Schema.Array(Watched),
});

type Model = typeof Model.Type;

export const PocketSection = Actor.define('Pocket', {
  requires: [Pocket, PocketRpc],
  props: Schema.Struct({
    account: Schema.String,
    writable: Schema.Boolean,
  }),
  model: Model,
  message: Schema.TaggedUnion({
    AddWallet: { id: Schema.String, name: Schema.String },
    Change: { id: Schema.String, wallet: Schema.String, amount: Schema.Int },
    Move: {
      id: Schema.String,
      from: Schema.String,
      to: Schema.String,
      amount: Schema.Int,
    },
    Remove: { id: Schema.String },
    Watch: { wallet: Schema.String },
    Elsewhere: { id: Schema.String, wallet: Schema.String },
    Ended: { write: Write, failed: Schema.NullOr(Schema.String) },
  }),
  data: { wallets: Wallets.result, entries: Entries.result },
});

const mutationOf = (write: Write) => {
  switch (write._tag) {
    case 'CreateWallet': {
      const { _tag, ...args } = write;
      return CreateWallet(args);
    }
    case 'Post': {
      const { _tag, ...args } = write;
      return Post(args);
    }
    case 'Transfer': {
      const { _tag, ...args } = write;
      return Transfer(args);
    }
    case 'DeleteEntry': {
      const { _tag, ...args } = write;
      return DeleteEntry(args);
    }
  }
};

const reasonOf = (error: { readonly _tag: string }) => {
  switch (error._tag) {
    case 'Overdraft':
      return 'Not enough money';
    case 'NotFound':
      return 'Already deleted elsewhere';
    case 'Invalid':
      return (error as { readonly _tag: string; readonly reason: string })
        .reason;
    case 'AccountChanged':
      return 'The account changed first';
    case 'Unauthenticated':
      return 'Signed out first';
    default:
      return `Not saved: ${error._tag}`;
  }
};

const save = Command.make('Save', {
  args: Write,
  run: (write) =>
    mutationOf(write).pipe(
      Effect.as(null),
      Effect.catch((error) => Effect.succeed(reasonOf(error))),
      Effect.map((failed) => ({ _tag: 'Ended' as const, write, failed })),
    ),
});

const depositElsewhere = Command.make('DepositElsewhere', {
  args: Schema.Struct({
    account: Schema.String,
    id: Schema.String,
    walletId: Schema.String,
  }),
  run: ({ account, id, walletId }) =>
    Effect.gen(function* () {
      const rpc = yield* PocketRpc;
      yield* rpc.post(account, {
        id,
        walletId,
        amount: 100,
        note: 'From another device',
      });
    }).pipe(
      Effect.catch((error) =>
        Effect.logWarning('A deposit made elsewhere was refused', error),
      ),
    ),
});

const sameSpot = (write: Write) => (refusal: typeof Refused.Type) =>
  refusal.account === write.account && refusal.at === atOf(write);

const ask = (model: Model, write: Write) => ({
  model: {
    ...model,
    writes: [...model.writes, write],
    refused: model.refused.filter((each) => !sameSpot(write)(each)),
  },
  command: save(write),
});

const end = (model: Model, write: Write, failed: string | null) => {
  const done = model.writes.find(
    (each) => each._tag === write._tag && each.id === write.id,
  );
  if (done === undefined) return { model };
  return {
    model: {
      ...model,
      writes: model.writes.filter((each) => each !== done),
      refused:
        failed === null
          ? model.refused
          : [
              ...model.refused.filter((each) => !sameSpot(done)(each)),
              { account: done.account, at: atOf(done), reason: failed },
            ],
    },
  };
};

export const watchedBy = (model: Model, account: string) =>
  model.watching
    .filter((each) => each.account === account)
    .map(({ wallet }) => wallet);

const watch = (model: Model, account: string, wallet: string): Model => {
  const at = (each: typeof Watched.Type) =>
    each.account === account && each.wallet === wallet;
  return {
    ...model,
    watching: model.watching.some(at)
      ? model.watching.filter((each) => !at(each))
      : [...model.watching, { account, wallet }],
  };
};

export const nextWalletName = (names: ReadonlyArray<string>) => {
  let n = 1;
  while (names.includes(`Wallet ${n}`)) n++;
  return `Wallet ${n}`;
};

export const PocketLive = PocketSection.build({
  init: () => ({ model: { writes: [], refused: [], watching: [] } }),
  data: {
    wallets: Wallets.follow(({ props }) => ({ account: props.account })),
    entries: Entries.follow(({ model, props }) => ({
      account: props.account,
      wallets: watchedBy(model, props.account),
    })),
  },
  on: {
    AddWallet: ({ id, name }, { model, props }) =>
      props.writable
        ? ask(model, { _tag: 'CreateWallet', account: props.account, id, name })
        : {},
    Change: ({ id, wallet, amount }, { model, props }) =>
      props.writable
        ? ask(model, {
            _tag: 'Post',
            account: props.account,
            id,
            walletId: wallet,
            amount,
            note: '',
          })
        : {},
    Move: ({ id, from, to, amount }, { model, props }) =>
      props.writable
        ? ask(model, {
            _tag: 'Transfer',
            account: props.account,
            id,
            from,
            to,
            amount,
            note: '',
          })
        : {},
    Remove: ({ id }, { model, props }) =>
      props.writable
        ? ask(model, { _tag: 'DeleteEntry', account: props.account, id })
        : {},
    Watch: ({ wallet }, { model, props }) => ({
      model: watch(model, props.account, wallet),
    }),
    Elsewhere: ({ id, wallet }, { props }) =>
      props.writable
        ? {
            command: depositElsewhere({
              account: props.account,
              id,
              walletId: wallet,
            }),
          }
        : {},
    Ended: ({ write, failed }, { model }) => end(model, write, failed),
  },
});
