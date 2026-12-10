import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica, type Wire } from '@kestack/std-toolkit/replica';
import { Listing, TabRow } from '../../../logic/shared/index.ts';

const TAB = 'tab';

const encodeTab = Schema.encodeEffect(TabRow.entity);

const keeping = Replica.mutation('Account.keepTab', {
  uses: [Listing],
  into: ({ account }: { readonly account: string; readonly tab: string }) => [
    Listing.at(account),
  ],
  run: ({ tab }: { readonly account: string; readonly tab: string }) =>
    Effect.flatMap(nextUlid, (_u) =>
      encodeTab({
        value: { id: TAB, tab },
        meta: { _e: TabRow.name, _v: TabRow.latestVersion, _u, _d: false },
      }),
    ).pipe(
      Effect.map((wire) => [wire as Wire]),
      Effect.orDie,
    ),
});

export const keepTab = Command.make('keepTab', {
  args: Schema.Struct({ account: Schema.String, tab: Schema.String }),
  run: (args) =>
    keeping(args).pipe(
      Effect.asVoid,
      Effect.catch((error) =>
        Effect.logWarning('Could not keep the tab shown', error),
      ),
    ),
});
