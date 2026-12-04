import { Effect, Stream } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import {
  type Harness,
  type HarnessCard,
  HarnessFailed,
  HarnessNotEnabled,
  HarnessNotReady,
  ProjectNotFound,
} from '../../../../contract/index.ts';
import { projects, settings } from '../../../db/index.ts';
import { Disk } from '../../../services/disk/contract/index.ts';
import { Harnesses } from '../../../services/harnesses/contract/index.ts';
import { cardsOf, whyNotReady, type CodeShape } from '../shared/index.ts';
import { type Asking, type Code, codeIn, isRead, opened } from './asking.ts';

export const TEST_PROMPT = 'Reply with one short line to say you are ready.';

const sameCards = (
  one: ReadonlyArray<HarnessCard>,
  other: ReadonlyArray<HarnessCard>,
) => JSON.stringify(one) === JSON.stringify(other);

const cardOf = (code: Code, harness: Harness) =>
  cardsOf(code).find((card) => card.harness === harness)!;

export const enabled = (self: Asking, harness: Harness) =>
  Effect.flatMap(opened(self), ({ model }) =>
    model.enabled.includes(harness)
      ? Effect.void
      : Effect.fail(new HarnessNotEnabled({ harness })),
  );

const setEnabled = (self: Asking, harness: Harness, on: boolean) =>
  Effect.gen(function* () {
    yield* settings.setEnabled(harness, on);
    yield* self.send({ _tag: 'EnabledSet', harness, enabled: on });
    return cardOf(yield* self.get, harness);
  });

export const harnessOperations = {
  harnesses: (self) =>
    self.changes.pipe(
      Stream.filter(isRead),
      Stream.mapEffect(codeIn),
      Stream.map(cardsOf),
      Stream.changesWith(sameCards),
    ),
  checkHarnesses: (self) =>
    Effect.gen(function* () {
      yield* opened(self);
      yield* self.send({ _tag: 'CheckAsked' });
      const { round } = (yield* self.get).model;
      yield* self.until(({ model }) =>
        Object.values(model.found).every(
          (checked) =>
            checked.round > round ||
            (checked.round === round && checked.found._tag !== 'Checking'),
        ),
      );
    }),
  enableHarness: (self, { harness }) =>
    Effect.gen(function* () {
      const why = whyNotReady((yield* opened(self)).model.found[harness].found);
      if (why !== null) return yield* new HarnessNotReady({ harness, why });
      return yield* setEnabled(self, harness, true);
    }),
  disableHarness: (self, { harness }) => setEnabled(self, harness, false),
  testHarness: (self, { harness }) =>
    Effect.gen(function* () {
      yield* enabled(self, harness);
      const scratch = yield* (yield* Disk).scratch;
      return yield* (yield* Harnesses)
        .ask(harness, scratch, TEST_PROMPT)
        .pipe(Effect.mapError((why) => new HarnessFailed({ harness, why })));
    }),
  skills: (self, { project, harness }) =>
    Effect.gen(function* () {
      const found = yield* projects.get(project);
      if (found === null) return yield* new ProjectNotFound({ project });
      yield* enabled(self, harness);
      return yield* (yield* Harnesses).drivers[harness]
        .skills(found.path)
        .pipe(Effect.mapError((why) => new HarnessFailed({ harness, why })));
    }),
} satisfies OperationsOf<typeof CodeShape>;
