import { Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  Frames,
  type Heard,
} from '../../../../../../services/frames/contract/index.ts';
import { Pages } from '../../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import { isOpen, type PluginTabShape } from './shared/index.ts';

const ANSWER_WITHIN = '20 seconds';

export const findingWorkers: WorkersOf<typeof PluginTabShape, 'Finding'> = {
  find: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const url = yield* Effect.flatMap(Pages, (pages) =>
          pages.url(model.plugin),
        );
        yield* self.send({ _tag: 'Found', url });
      }),
  },
};

export const loadingWorkers: WorkersOf<typeof PluginTabShape, 'Loading'> = {
  patience: {
    while: (tab) => !tab.state.heard && isOpen(tab),
    run: (self) =>
      self
        .send({ _tag: 'PageFailed', why: 'Its page did not answer in time.' })
        .pipe(Effect.delay(ANSWER_WITHIN)),
  },
};

export const failedWorkers: WorkersOf<typeof PluginTabShape, 'Failed'> = {
  comeBack: {
    run: (self) =>
      self.changes.pipe(
        Stream.map(({ props }) => props.standing),
        Stream.changes,
        Stream.drop(1),
        Stream.filter((standing) => standing === 'running'),
        Stream.take(1),
        Stream.runForEach(() => self.send({ _tag: 'Retried' })),
      ),
  },
};

const hear =
  (self: SelfOf<typeof PluginTabShape>) =>
  (heard: Heard): Effect.Effect<unknown, never, Frames | Phone> => {
    switch (heard._tag) {
      case 'FrameOpening':
        return self.send({ _tag: 'PageOpening' });
      case 'FrameDrawn':
        return self.send({ _tag: 'PageDrawn' });
      case 'FrameFailed':
        return self.send({ _tag: 'PageFailed', why: heard.why });
      case 'FrameFills':
        return self.send({ _tag: 'PageFills', fills: heard.fills });
      case 'PhoneAsked':
        return Effect.gen(function* () {
          const frames = yield* Frames;
          const phone = yield* Phone;
          const { model } = yield* self.get;
          const answer = yield* phone.answer(model, heard.ask);
          yield* frames.tell(model, {
            _tag: 'PhoneAnswered',
            id: heard.id,
            answer,
          });
        });
    }
  };

export const workers: WorkersOf<typeof PluginTabShape> = {
  forget: {
    while: ({ model, props }) =>
      model.refused !== null && props.standing !== 'failed',
    run: (self) => self.send({ _tag: 'ReloadEnded', refused: null }),
  },
  line: {
    run: (self) =>
      Effect.gen(function* () {
        const frames = yield* Frames;
        const phone = yield* Phone;
        const { model } = yield* self.get;
        yield* Effect.forkScoped(
          Stream.runForEach(phone.news(model), (news) =>
            frames.tell(model, { _tag: 'PhoneTold', news }),
          ),
        );
        yield* frames
          .heard(model)
          .pipe(
            Stream.mapEffect(hear(self), { concurrency: 4 }),
            Stream.runDrain,
          );
      }),
  },
};
