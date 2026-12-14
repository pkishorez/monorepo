import { Effect, Stream } from 'effect';
import type { SharedLink } from '@kestack/connect-protocol/frame';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Agents } from '../../../../services/agents/contract/index.ts';
import { Network } from '../../../../services/network/contract/index.ts';
import { Pages } from '../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../services/phone/contract/index.ts';
import {
  type AccountShape,
  attendedOf,
  phonePlansOf,
  PLUGIN_TAB,
  planOf,
  showsOwnScreen,
  soleHandsOf,
  soleHandOf,
} from './shared/index.ts';

export const workers: WorkersOf<typeof AccountShape> = {
  attending: {
    each: attendedOf,
    run: (self, computer) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const agents = yield* Agents;
        yield* Stream.runForEach(
          agents.attention({ account: model.id, computer }),
          (attention) =>
            self.send({ _tag: 'AttentionHeard', computer, attention }),
        ).pipe(Effect.catch(() => Effect.void));
      }),
  },
  tidying: {
    each: phonePlansOf,
    run: (self, key) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const { plugin, keep } = planOf(key);
        const phone = yield* Phone;
        yield* phone.keepComputers({ plugin, account: model.id }, keep);
      }),
  },
  handing: {
    each: soleHandsOf,
    run: (self, key) =>
      self.send({ _tag: 'LinkAppChosen', ...soleHandOf(key) }),
  },
  launched: {
    while: showsOwnScreen,
    run: () => Effect.flatMap(Phone, (phone) => phone.shown),
  },
  tapping: {
    run: (self) =>
      Effect.flatMap(Phone, (phone) =>
        Stream.runForEach(phone.tapped, (plugin) =>
          self.send({ _tag: 'TabChosen', tab: `${PLUGIN_TAB}${plugin}` }),
        ),
      ),
  },
};

type Setter<A> = { readonly set: (value: A) => Effect.Effect<void> };

export const data = {
  online: {
    read: ({ set }: Setter<boolean>) =>
      Effect.flatMap(Network, ({ online }) => Stream.runForEach(online, set)),
  },
  local: {
    read: ({ set }: Setter<boolean>) =>
      Effect.flatMap(Pages, ({ local }) => Effect.flatMap(local, set)),
  },
  shared: {
    read: ({ set }: Setter<ReadonlyArray<SharedLink>>) =>
      Effect.flatMap(Phone, ({ shared }) => Stream.runForEach(shared, set)),
  },
};
