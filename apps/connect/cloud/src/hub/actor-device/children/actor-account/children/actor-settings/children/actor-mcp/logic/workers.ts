import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';
import type { McpShape } from './shared/index.ts';

export const workers: WorkersOf<typeof McpShape> = {
  url: {
    while: ({ model }) => model.url === null,
    run: (self) =>
      Effect.gen(function* () {
        const cloud = yield* Cloud;
        yield* self.send({ _tag: 'UrlFound', url: yield* cloud.mcp });
      }),
  },
};

export const loadingWorkers: WorkersOf<typeof McpShape, 'Loading'> = {
  tokens: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const cloud = yield* Cloud;
        yield* cloud.tokens(model.account).pipe(
          Effect.flatMap((tokens) =>
            self.send({ _tag: 'TokensListed', tokens }),
          ),
          Effect.catch(({ reason }) =>
            self.send({ _tag: 'TokensUnreachable', reason }),
          ),
        );
      }),
  },
};
