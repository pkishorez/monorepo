import { Effect } from 'effect';
import type { Layer } from 'effect';
import type { AppContract, AppParts } from '../app-contract/index.ts';
import { liveChanges } from './changes.ts';
import { handlersOf } from './handlers.ts';
import type { AppHandlers, ReadyHandlers } from './handlers.ts';

const callOf = (
  { feed, follow, answer }: ReadyHandlers,
  name: string,
  part: AppParts[string],
) => {
  if (part.kind === 'collection')
    return ({ after }: { readonly after: string | null }) =>
      liveChanges(feed(name), after);
  return part.kind === 'single' && part.live ? follow(name) : answer(name);
};

export const callsLayer = <Parts extends AppParts>(
  contract: AppContract<Parts>,
): Layer.Layer<any, never, AppHandlers<Parts>> =>
  contract.calls.toLayer(
    Effect.map(
      handlersOf<Parts>(),
      (handlers) =>
        Object.fromEntries(
          Object.entries(contract.parts).map(([name, part]) => [
            name,
            callOf(handlers, name, part),
          ]),
        ) as never,
    ),
  ) as never;
