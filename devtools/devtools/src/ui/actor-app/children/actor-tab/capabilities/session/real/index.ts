import { Effect, Layer } from 'effect';
import { Page } from '@kestack/devtools-kabuki/devtools';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../../../services/devtools-server/contract/index.js';
import type { TabShape } from '../../../logic/shared/index.js';

export const sessionOf = (self: SelfOf<typeof TabShape>) =>
  Layer.merge(
    Layer.unwrap(
      Effect.gen(function* () {
        const server = yield* DevtoolsServer;
        const { props } = yield* self.get;
        return server.session(props.name);
      }),
    ),
    Layer.succeed(Page)({ keep: () => Effect.void }),
  );
