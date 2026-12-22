import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { Chosen } from './children/actor-browser/index.js';
import type { BrowsersShape } from './shape.js';

type Self = SelfOf<typeof BrowsersShape>;

export const open = (self: Self, { chosen }: { readonly chosen: Chosen }) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'Chose', chosen });
    const { model } = yield* self.get;
    return model.browsers.some((one) => one === chosen)
      ? ('Opened' as const)
      : ('Held' as const);
  });

export const waitGone = (self: Self, { id }: { readonly id: string }) =>
  Effect.asVoid(
    self.until(({ model }) => !model.browsers.some((one) => one.id === id)),
  );
