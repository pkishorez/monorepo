import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Decks } from '../../../services/decks/contract/index.ts';
import { Memory } from '../../services/memory/contract/index.ts';
import { ShowLink } from '../../../services/show-link/contract/index.ts';
import { Sources } from '../../../services/sources/contract/index.ts';
import { Windows } from '../../../services/windows/contract/index.ts';
import { FIRST_STAGE_SIZE } from '../../../logic/shared/index.ts';
import type { ControlShape } from './shared/index.ts';
import { stageMenu } from './shared/index.ts';
import type { StagePick } from '../../../services/windows/contract/index.ts';

const showKey = (deck: string | null) => deck ?? '__windows__';

const fromStage = (pick: StagePick) =>
  typeof pick === 'object'
    ? ({ _tag: 'Picked', id: pick.show } as const)
    : pick === 'hide'
      ? ({ _tag: 'Hid', hidden: true } as const)
      : pick === 'end'
        ? ({ _tag: 'Ended' } as const)
        : ({ _tag: 'Chosen', pick } as const);

export const workers: WorkersOf<typeof ControlShape> = {
  recall: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const remembered = yield* (yield* Memory).recall(showKey(model.deck));
        yield* self.send({
          _tag: 'Recalled',
          watched: remembered?.watched ?? [],
          follow: remembered?.follow ?? true,
          stageSize: remembered?.stageSize ?? FIRST_STAGE_SIZE,
          onTop: remembered?.onTop ?? false,
        });
      }),
  },
  list: {
    each: ({ state, model }) => [`${state._tag}:${model.reloads}`],
    run: (self) =>
      Effect.gen(function* () {
        const sources = yield* Sources;
        while (true) {
          const [permission, list] = yield* Effect.all(
            [sources.permission, sources.list],
            { concurrency: 2 },
          );
          yield* self.send({ _tag: 'Listed', sources: list, permission });
          yield* Effect.sleep('1 second');
        }
      }),
  },
  keep: {
    each: ({ model }) =>
      model.recalled
        ? [
            JSON.stringify({
              watched: model.watched,
              follow: model.follow,
              stageSize: model.stageSize,
              onTop: model.onTop,
            }),
          ]
        : [],
    run: (self, key) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        yield* (yield* Memory).keep(showKey(model.deck), JSON.parse(key));
      }),
  },
  pin: {
    each: ({ model }) => (model.recalled ? [String(model.onTop)] : []),
    run: (_, onTop) =>
      Effect.gen(function* () {
        yield* (yield* Windows).pinStage(onTop === 'true');
      }),
  },
  catalogue: {
    run: (self) =>
      Effect.gen(function* () {
        const decks = yield* Decks;
        while (true) {
          yield* decks.watch.pipe(
            Stream.runForEach((list) =>
              self.send({ _tag: 'Catalogued', decks: list }),
            ),
            Effect.ignore,
          );
          yield* Effect.sleep('2 seconds');
        }
      }),
  },
  picks: {
    run: (self) =>
      Effect.gen(function* () {
        yield* (yield* Windows).stagePicks.pipe(
          Stream.runForEach((pick) => self.send(fromStage(pick))),
        );
      }),
  },
  menu: {
    each: (self) => [JSON.stringify(stageMenu(self))],
    run: (_, key) =>
      Effect.gen(function* () {
        yield* (yield* Windows).describeStage(JSON.parse(key));
      }),
  },
  stage: {
    run: (self) =>
      Effect.gen(function* () {
        const windows = yield* Windows;
        yield* windows.stageOpen.pipe(
          Stream.runForEach((open) =>
            self.send({ _tag: 'StageChanged', open }),
          ),
        );
      }),
  },
};

export const playingWorkers: WorkersOf<typeof ControlShape, 'Playing'> = {
  link: {
    run: (self) =>
      Effect.gen(function* () {
        const link = yield* ShowLink;
        yield* link.heard.pipe(
          Stream.runForEach((signal) => self.send({ _tag: 'Heard', signal })),
        );
      }),
  },
  configure: {
    each: ({ model }) => [
      JSON.stringify({
        deck: model.deck,
        watched: model.watched,
        follow: model.follow,
        stageSize: model.stageSize,
        greetings: model.greetings,
      }),
    ],
    run: (_, key) =>
      Effect.gen(function* () {
        const { deck, watched, follow, stageSize } = JSON.parse(key);
        yield* (yield* ShowLink).send({
          _tag: 'Configured',
          deck,
          watched,
          follow,
          stageSize,
          ratio: globalThis.devicePixelRatio || 1,
        });
      }),
  },
};
