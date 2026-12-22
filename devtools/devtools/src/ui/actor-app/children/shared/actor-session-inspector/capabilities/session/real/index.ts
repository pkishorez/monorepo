import { Effect, Layer } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../../../../../services/devtools-server/contract/index.js';
import type { SessionInspectorShape } from '../../../shape.js';

export const sessionLayer = (self: SelfOf<typeof SessionInspectorShape>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const server = yield* DevtoolsServer;
      const { props } = yield* self.get;
      return server.session(props.name);
    }),
  );
