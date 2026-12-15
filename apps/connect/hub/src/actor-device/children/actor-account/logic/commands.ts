import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { LastTab } from '../../../../replica/index.ts';
import { Phone } from '../../../../services/phone/contract/index.ts';
import { PLUGIN_TAB } from './shared/index.ts';

export const keepTab = Command.make('keepTab', {
  args: Schema.Struct({ account: Schema.String, tab: Schema.String }),
  run: (args) =>
    Effect.andThen(
      Effect.flatMap(Phone, (phone) => phone.feel('tick')),
      kept(args),
    ),
});

const kept = ({
  account,
  tab,
}: {
  readonly account: string;
  readonly tab: string;
}) =>
  LastTab.effect
    .upsert({ account }, [{ id: 'tab', tab }])
    .pipe(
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
