import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Signal } from '../../../logic/shared/index.ts';
import { ShowLink } from '../../../services/show-link/contract/index.ts';
import { Sources } from '../../../services/sources/contract/index.ts';
import { Windows } from '../../../services/windows/contract/index.ts';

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

export const pinStage = Command.make('pinStage', {
  args: Schema.Struct({ onTop: Schema.Boolean }),
  run: ({ onTop }) =>
    Effect.gen(function* () {
      yield* (yield* Windows).pinStage(onTop);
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
