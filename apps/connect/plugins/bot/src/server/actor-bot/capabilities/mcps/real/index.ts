import { Effect, Layer, Option, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { BotPlugin, type McpPick } from '../../../../../contract/index.ts';
import { type BotShape, reachOf } from '../../../logic/shared/index.ts';
import { Mcps } from '../contract/index.ts';

export const mcpsOver = (self: SelfOf<typeof BotShape>) =>
  Layer.succeed(
    Mcps,
    Mcps.of({
      reach: (picks: ReadonlyArray<McpPick>) =>
        self.changes.pipe(
          Stream.map(({ data }) => data.directory.value),
          Stream.filter(
            (directory): directory is NonNullable<typeof directory> =>
              directory !== null,
          ),
          Stream.runHead,
          Effect.map((first) =>
            reachOf(Option.getOrThrow(first), BotPlugin.name, picks),
          ),
        ),
    }),
  );
