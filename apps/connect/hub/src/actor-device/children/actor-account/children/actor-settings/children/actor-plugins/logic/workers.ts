import { Effect, Stream } from 'effect';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';
import type { Offered } from './shared/index.ts';

export const data = {
  offered: {
    args: ({ model }: { readonly model: { readonly account: string } }) => ({
      account: model.account,
    }),
    read: ({
      args,
      set,
    }: {
      readonly args: { readonly account: string };
      readonly set: (offered: ReadonlyArray<Offered>) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Cloud, (cloud) =>
        Stream.runForEach(cloud.releases(args.account), (releases) =>
          set(releases.map(({ name, permissions }) => ({ name, permissions }))),
        ),
      ),
  },
};
