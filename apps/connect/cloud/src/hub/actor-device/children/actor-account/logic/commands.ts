import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica, type Wire } from '@kestack/std-toolkit/replica';
import { Phone } from '../../../../services/phone/contract/index.ts';
import { Listing, TabRow } from '../../../logic/shared/index.ts';
import { PLUGIN_TAB } from './shared/index.ts';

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
    Effect.andThen(
      Effect.flatMap(Phone, (phone) => phone.feel('tick')),
      kept(args),
    ),
});

const kept = (args: { readonly account: string; readonly tab: string }) =>
  keeping(args).pipe(
    Effect.asVoid,
    Effect.catch((error) =>
      Effect.logWarning('Could not keep the tab shown', error),
    ),
  );

export const handLink = Command.make('handLink', {
  args: Schema.Struct({ account: Schema.String, plugin: Schema.String }),
  run: ({ account, plugin }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('success');
      yield* kept({ account, tab: `${PLUGIN_TAB}${plugin}` });
    }),
});

export const takeLink = Command.make('takeLink', {
  args: Schema.Struct({ link: Schema.String }),
  run: ({ link }) => Effect.flatMap(Phone, (phone) => phone.taken(link)),
});
