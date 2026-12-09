import { Effect, Schema, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { oldToNew, Replica, type Wire } from '@kestack/std-toolkit/replica';
import { Letter } from '../../../../../server/rpc/contract/index.ts';
import { Vault } from '../../../../../services/vault/contract/index.ts';

const signedInAs = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(Accounts, ({ state }) =>
      Stream.map(
        state,
        (now) => now._tag === 'SignedIn' && now.active.id === key,
      ),
    ),
  );

const following = ({
  key,
  after,
}: {
  readonly key: string;
  readonly after: Wire | null;
}) => Stream.unwrap(Effect.map(Vault, (vault) => vault.letters(key, after)));

export const LettersReplica = Replica.make('letters', {
  key: Schema.String,
  gate: signedInAs,
  gcTime: '30 seconds',
  collections: {
    letters: { schema: Letter, sync: oldToNew({ subscribe: following }) },
  },
});
