import { Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  type FrameEvent,
  Frames,
} from '../../../../../../services/frames/contract/index.ts';
import { Pages } from '../../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import { hasSettled, isOpen, type PluginTabShape } from './shared/index.ts';

const ANSWER_WITHIN = '20 seconds';

export const findingWorkers: WorkersOf<typeof PluginTabShape, 'Finding'> = {
  find: {
    run: (self) =>
      Effect.gen(function* () {
        const pages = yield* Pages;
        const local = yield* pages.local;
        yield* self.send({ _tag: 'Found', local });
      }),
  },
};

export const buildingWorkers: WorkersOf<typeof PluginTabShape, 'Building'> = {
  build: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const pages = yield* Pages;
        return yield* pages.build(model);
      }).pipe(
        Effect.timeoutOrElse({
          duration: ANSWER_WITHIN,
          orElse: () =>
            Effect.fail({ why: 'Cloud took too long to give its page.' }),
        }),
        Effect.matchEffect({
          onSuccess: ({ url, version }) =>
            self.send({ _tag: 'PageBuilt', url, version }),
          onFailure: ({ why }) => self.send({ _tag: 'PageMissing', why }),
        }),
      ),
  },
};

export const loadingWorkers: WorkersOf<typeof PluginTabShape, 'Loading'> = {
  patience: {
    while: isOpen,
    run: (self) =>
      self
        .send({ _tag: 'PageFailed', why: 'Its page did not answer in time.' })
        .pipe(Effect.delay(ANSWER_WITHIN)),
  },
};

export const failedWorkers: WorkersOf<typeof PluginTabShape, 'Failed'> = {
  comeBack: {
    run: (self) =>
      Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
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
  (event: FrameEvent): Effect.Effect<unknown> => {
    switch (event._tag) {
      case 'Connected':
        return self.send({ _tag: 'PageOpening' });
      case 'Ready':
        return self.send({ _tag: 'PageDrawn' });
      case 'Failed':
        return self.send({ _tag: 'PageFailed', why: event.why });
      case 'Fills':
        return self.send({ _tag: 'PageFills', fills: event.fills });
      case 'SettingsAsked':
        return self.send({ _tag: 'PageAskedSettings' });
      case 'LinkTaken':
        return self.send({ _tag: 'PageTookLink', id: event.id });
      case 'CheckAsked':
      case 'UpdateAsked':
        return Effect.void;
    }
  };

export const workers: WorkersOf<typeof PluginTabShape> = {
  launched: {
    while: hasSettled,
    run: () => Effect.flatMap(Phone, (phone) => phone.shown),
  },
  forget: {
    while: ({ model, props }) =>
      model.refused !== null && props.standing !== 'failed',
    run: (self) => self.send({ _tag: 'ReloadEnded', refused: null }),
  },
  links: {
    run: (self) =>
      Effect.gen(function* () {
        const frames = yield* Frames;
        const { model } = yield* self.get;
        yield* frames.showLinks(
          model,
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(({ props }) => props.links),
            Stream.changesWith(
              (one, other) =>
                one.map(({ id }) => id).join() ===
                other.map(({ id }) => id).join(),
            ),
          ),
        );
      }),
  },
  version: {
    run: (self) =>
      Effect.gen(function* () {
        const frames = yield* Frames;
        const { model } = yield* self.get;
        yield* frames.showVersion(
          model,
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(({ model: now }) => now.version),
            Stream.changes,
          ),
        );
      }),
  },
  line: {
    run: (self) =>
      Effect.gen(function* () {
        const frames = yield* Frames;
        const { model } = yield* self.get;
        yield* frames
          .events(model)
          .pipe(
            Stream.mapEffect(hear(self), { concurrency: 4 }),
            Stream.runDrain,
          );
      }),
  },
};
