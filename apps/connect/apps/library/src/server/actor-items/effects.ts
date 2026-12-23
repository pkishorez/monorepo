import { Effect, Stream } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { TOOLS } from '../rpc/library/contract/index.ts';
import type { Tool } from '../rpc/library/contract/index.ts';
import { Programs } from '../services/programs/contract/index.ts';
import { Shelf } from '../services/shelf/contract/index.ts';
import type { ItemsShape } from './shape.ts';

type Self = SelfOf<typeof ItemsShape>;

const RECOVER_AGAIN_AFTER = '5 seconds';
const LOOK_AGAIN_AFTER = '30 seconds';

export const recover = (self: Self): Effect.Effect<void, never, Shelf> =>
  Effect.flatMap(Shelf, ({ videos }) => videos).pipe(
    Effect.flatMap((rows) => self.send({ _tag: 'Recovered', rows })),
    Effect.catch(({ why }) =>
      Effect.logWarning('The Library could not be read', why).pipe(
        Effect.andThen(Effect.sleep(RECOVER_AGAIN_AFTER)),
        Effect.andThen(recover(self)),
      ),
    ),
  );

export const check = (self: Self, key: string) =>
  Effect.gen(function* () {
    const tool = TOOLS.find((one) => one === key);
    if (tool === undefined) return;
    const state = yield* (yield* Programs).check(tool);
    yield* self.send({ _tag: 'ToolChecked', tool, state });
  });

export const lookAgain = (self: Self, key: string) =>
  Effect.sleep(LOOK_AGAIN_AFTER).pipe(
    Effect.andThen(check(self, key)),
    Effect.forever,
  );

const isChecking = (tools: Readonly<Record<Tool, string>>) =>
  Object.values(tools).includes('Checking');

export const operations = {
  add: (self, { row }) =>
    Effect.gen(function* () {
      yield* self.until(({ state }) => state._tag === 'Open');
      yield* self.send({ _tag: 'Added', row });
      const { model } = yield* self.until(({ model }) =>
        model.items.some(
          (item) =>
            item.videoId === row.videoId ||
            item.row.youtubeId === row.youtubeId,
        ),
      );
      const isIn = model.items.some(
        (item) =>
          item.videoId === row.videoId && item.row.youtubeId === row.youtubeId,
      );
      if (!isIn)
        return yield* Effect.fail({
          _tag: 'Refused',
          why: 'This video is in your Library already',
        } as const);
    }),
  tools: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.map(({ model }) => model.tools),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  checkTools: (self) =>
    Effect.andThen(
      self.send({ _tag: 'ToolsAsked' }),
      Effect.asVoid(self.until(({ model }) => !isChecking(model.tools))),
    ),
} satisfies OperationsOf<typeof ItemsShape>;
