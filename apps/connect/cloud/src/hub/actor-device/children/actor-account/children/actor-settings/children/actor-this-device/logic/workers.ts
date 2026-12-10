import { Effect, Stream } from 'effect';
import { Pages } from '../../../../../../../../services/pages/contract/index.ts';
import { Storage } from '../../../../../../../../services/storage/contract/index.ts';
import type { Door, Kept } from './shared/index.ts';

type Setter<A> = { readonly set: (value: A) => Effect.Effect<void> };

export const data = {
  kept: {
    read: ({ set }: Setter<Kept>) =>
      Effect.flatMap(Storage, ({ kept }) => Stream.runForEach(kept, set)),
  },
  doors: {
    args: ({
      props,
    }: {
      readonly props: {
        readonly plugins: ReadonlyArray<{ readonly name: string }>;
      };
    }) => ({ plugins: props.plugins.map(({ name }) => name) }),
    read: ({
      args,
      set,
    }: Setter<ReadonlyArray<Door>> & {
      readonly args: { readonly plugins: ReadonlyArray<string> };
    }) =>
      Effect.flatMap(Pages, (pages) =>
        Effect.forEach(args.plugins, (plugin) =>
          Effect.map(pages.url(plugin), (url) => ({ plugin, url })),
        ),
      ).pipe(Effect.flatMap(set)),
  },
};
