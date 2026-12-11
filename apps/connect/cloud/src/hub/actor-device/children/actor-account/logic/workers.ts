import { Effect, Schedule, Stream } from 'effect';
import type { SharedLink } from '@kestack/connect-protocol/frame';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Doors } from '../../../../services/doors/contract/index.ts';
import { Network } from '../../../../services/network/contract/index.ts';
import { Phone } from '../../../../services/phone/contract/index.ts';
import {
  type AccountShape,
  codeOf,
  codesOf,
  doorPlansOf,
  PLUGIN_TAB,
  planOf,
  soleHandsOf,
  soleHandOf,
} from './shared/index.ts';

const AGAIN = Schedule.spaced('1 minute');

export const workers: WorkersOf<typeof AccountShape> = {
  keeping: {
    each: codesOf,
    run: (self, key) =>
      Effect.gen(function* () {
        const { plugin } = codeOf(key);
        const doors = yield* Doors;
        yield* doors.keepCode(plugin).pipe(
          Effect.tapError(() =>
            self.send({ _tag: 'CodeChecked', plugin, kept: false }),
          ),
          Effect.retry(AGAIN),
          Effect.andThen(
            self.send({ _tag: 'CodeChecked', plugin, kept: true }),
          ),
          Effect.ignore,
        );
      }),
  },
  tidying: {
    each: doorPlansOf,
    run: (self, key) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const { plugin, keep } = planOf(key);
        const doors = yield* Doors;
        yield* doors.keepComputers(plugin, model.id, keep);
        const phone = yield* Phone;
        yield* phone.keepComputers({ plugin, account: model.id }, keep);
      }),
  },
  handing: {
    each: soleHandsOf,
    run: (self, key) =>
      self.send({ _tag: 'LinkAppChosen', ...soleHandOf(key) }),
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
  doors: {
    args: ({ model }: { readonly model: { readonly id: string } }) => ({
      account: model.id,
    }),
    read: ({
      args,
      set,
    }: Setter<ReadonlyArray<string>> & {
      readonly args: { readonly account: string };
    }) =>
      Effect.flatMap(Doors, (doors) =>
        Stream.runForEach(doors.known(args.account), set),
      ),
  },
  online: {
    read: ({ set }: Setter<boolean>) =>
      Effect.flatMap(Network, ({ online }) => Stream.runForEach(online, set)),
  },
  shared: {
    read: ({ set }: Setter<ReadonlyArray<SharedLink>>) =>
      Effect.flatMap(Phone, ({ shared }) => Stream.runForEach(shared, set)),
  },
};
