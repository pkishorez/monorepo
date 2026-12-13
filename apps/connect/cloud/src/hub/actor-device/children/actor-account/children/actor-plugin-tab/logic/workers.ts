import { Effect, Option, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  type FrameEvent,
  Frames,
} from '../../../../../../services/frames/contract/index.ts';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import { Pages } from '../../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import { hasSettled, isOpen, type PluginTabShape } from './shared/index.ts';

const ANSWER_WITHIN = '20 seconds';

export const findingWorkers: WorkersOf<typeof PluginTabShape, 'Finding'> = {
  find: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const pages = yield* Pages;
        const url = yield* pages.url(model.plugin);
        const local = yield* pages.local;
        if (url !== null && local) {
          const kept = yield* Stream.runHead(pages.kept(model.plugin)).pipe(
            Effect.map(Option.getOrNull),
          );
          if (kept !== null) {
            yield* self.send({ _tag: 'Found', url: kept.url, local: false });
            return;
          }
        }
        yield* self.send({ _tag: 'Found', url, local });
      }),
  },
};

export const installingWorkers: WorkersOf<typeof PluginTabShape, 'Installing'> =
  {
    install: {
      run: (self) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const pages = yield* Pages;
          const kept = yield* Effect.result(pages.prepare(model));
          yield* self.send(
            kept._tag === 'Success'
              ? { _tag: 'Installed', url: kept.success.url }
              : { _tag: 'InstallFailed', why: kept.failure.why },
          );
        }),
    },
  };

const sameVersions = (
  one: ReadonlyArray<string>,
  other: ReadonlyArray<string>,
) => one.join('\n') === other.join('\n');

const onlineVersions = (account: string, plugin: string) =>
  Stream.unwrap(
    Effect.map(Cloud, (cloud) =>
      cloud.listing(account).pipe(
        Stream.map((listing) =>
          listing._tag === 'Listed'
            ? [
                ...new Set(
                  listing.computers.flatMap(({ online, plugins }) =>
                    online
                      ? plugins.flatMap(({ plugin: name, on, version }) =>
                          name === plugin && on && version ? [version] : [],
                        )
                      : [],
                  ),
                ),
              ].toSorted()
            : [],
        ),
        Stream.changesWith(sameVersions),
      ),
    ),
  );

export const shownWorkers: WorkersOf<typeof PluginTabShape, 'Shown'> = {
  follow: {
    run: (self) =>
      Effect.gen(function* () {
        const pages = yield* Pages;
        if (!(yield* pages.local)) return;
        const { model } = yield* self.get;
        yield* Stream.zipLatest(
          onlineVersions(model.account, model.plugin),
          pages.kept(model.plugin).pipe(
            Stream.map((kept) => kept?.version ?? null),
            Stream.changes,
          ),
        ).pipe(
          Stream.filter(
            ([versions, kept]) =>
              kept !== null && versions.length > 0 && !versions.includes(kept),
          ),
          Stream.runForEach(([, kept]) =>
            Effect.gen(function* () {
              const now = yield* Effect.option(pages.update(model));
              if (Option.isSome(now) && now.value.version !== kept)
                yield* self.send({ _tag: 'Reframed', url: now.value.url });
            }),
          ),
        );
      }),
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
      case 'Updated':
        return self.send({ _tag: 'Reframed', url: event.url });
      case 'SettingsAsked':
        return self.send({ _tag: 'PageAskedSettings' });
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
