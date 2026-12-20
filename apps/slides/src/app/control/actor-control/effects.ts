import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Decks } from '../../services/decks/contract/index.ts';
import { Memory } from '../services/memory/contract/index.ts';
import { ShowLink } from '../../services/show-link/contract/index.ts';
import { Sources } from '../../services/sources/contract/index.ts';
import { Windows } from '../../services/windows/contract/index.ts';
import type { StagePick } from '../../services/windows/contract/index.ts';
import { FIRST_STAGE_SIZE, Signal } from '../../shared/index.ts';
import type { ControlShape } from './shape.ts';

type Self = SelfOf<typeof ControlShape>;

const showKey = (deck: string | null) => deck ?? '__windows__';

const fromStage = (pick: StagePick) =>
  typeof pick === 'object'
    ? ({ _tag: 'Picked', id: pick.show } as const)
    : pick === 'hide'
      ? ({ _tag: 'Hid', hidden: true } as const)
      : pick === 'end'
        ? ({ _tag: 'Ended' } as const)
        : ({ _tag: 'Chosen', pick } as const);

export const recall = (self: Self) =>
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
  });

export const list = (self: Self) =>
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
  });

export const keep = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* (yield* Memory).keep(showKey(model.deck), JSON.parse(key));
  });

export const pin = (_: Self, onTop: string) =>
  Effect.gen(function* () {
    yield* (yield* Windows).pinStage(onTop === 'true');
  });

export const catalogue = (self: Self) =>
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
  });

export const picks = (self: Self) =>
  Effect.gen(function* () {
    yield* (yield* Windows).stagePicks.pipe(
      Stream.runForEach((pick) => self.send(fromStage(pick))),
    );
  });

export const describeStage = (_: Self, key: string) =>
  Effect.gen(function* () {
    yield* (yield* Windows).describeStage(JSON.parse(key));
  });

export const watchStage = (self: Self) =>
  Effect.gen(function* () {
    const windows = yield* Windows;
    yield* windows.stageOpen.pipe(
      Stream.runForEach((open) => self.send({ _tag: 'StageChanged', open })),
    );
  });

export const listen = (self: Self) =>
  Effect.gen(function* () {
    const link = yield* ShowLink;
    yield* link.heard.pipe(
      Stream.runForEach((signal) => self.send({ _tag: 'Heard', signal })),
    );
  });

export const configure = (_: Self, key: string) =>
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
  });

export const openStage = Command.make('openStage', {
  args: Schema.Struct({ deck: Schema.NullOr(Schema.String) }),
  run: ({ deck }) =>
    Effect.gen(function* () {
      yield* (yield* Windows).openStage(deck);
    }),
});

export const closeStage = Command.make('closeStage', {
  run: () =>
    Effect.gen(function* () {
      yield* (yield* Windows).closeStage;
    }),
});

export const showStage = Command.make('showStage', {
  args: Schema.Struct({ visible: Schema.Boolean }),
  run: ({ visible }) =>
    Effect.gen(function* () {
      yield* (yield* Windows).showStage(visible);
    }),
});

export const signal = Command.make('signal', {
  args: Schema.Struct({ signal: Signal }),
  run: ({ signal }) =>
    Effect.gen(function* () {
      yield* (yield* ShowLink).send(signal);
    }),
});

export const openSettings = Command.make('openSettings', {
  run: () =>
    Effect.gen(function* () {
      yield* (yield* Sources).openSettings;
    }),
});

export const openLibrary = Command.make('openLibrary', {
  run: () =>
    Effect.gen(function* () {
      yield* (yield* Windows).openLibrary;
    }),
});
