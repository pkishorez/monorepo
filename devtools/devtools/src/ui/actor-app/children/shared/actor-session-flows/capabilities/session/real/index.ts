import { Effect, Layer } from 'effect';
import { noFlowNotes } from '@kestack/devtools-kabuki/devtools';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../../../../services/devtools-server/contract/index.js';
import type { SessionFlowsShape } from '../../../shape.js';

export const sessionLayer = (self: SelfOf<typeof SessionFlowsShape>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const server = yield* DevtoolsServer;
      const { props } = yield* self.get;
      return Layer.merge(server.session(props.name), noFlowNotes);
    }),
  );
