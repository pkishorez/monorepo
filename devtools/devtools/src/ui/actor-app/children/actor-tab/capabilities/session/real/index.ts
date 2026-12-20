import { Effect, Layer } from 'effect';
import { Page } from '@kestack/devtools-kabuki/devtools';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../../../services/devtools-server/contract/index.js';
import { Preferences } from '../../../../../../replica/index.js';
import { PanelTab, type TabShape } from '../../../shape.js';

export const sessionOf = (self: SelfOf<typeof TabShape>) =>
  Layer.merge(
    Layer.unwrap(
      Effect.gen(function* () {
        const server = yield* DevtoolsServer;
        const { props } = yield* self.get;
        return server.session(props.name);
      }),
    ),
    Layer.effect(Page)(
      Effect.gen(function* () {
        const preferences = yield* Preferences;
        return {
          keep: ({ tab }) =>
            Preferences.effect
              .upsert([PanelTab.row(tab)])
              .pipe(
                Effect.provideService(Preferences, preferences),
                Effect.ignore,
              ),
        };
      }),
    ),
  );
