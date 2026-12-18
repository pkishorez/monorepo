import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';

import type { ShotSize } from '../../../../../rpc/contract/index.js';
import {
  Shots,
  type ShotEvent,
} from '../../../../services/shots/contract/index.js';
import type { FakeAppShape } from './shared/index.js';

export interface Wanted {
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly story?: string | undefined;
  readonly alone?: boolean;
  readonly atOnce?: number | undefined;
  readonly scale?: number | undefined;
}

export const shotsFolder = (appFolder: string) => `${appFolder}/.shots`;

export const takeInto = (
  self: SelfOf<typeof FakeAppShape>,
  wanted: Wanted & { readonly folder: string },
) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const shots = yield* Shots;
      const { model } = yield* self.get;
      return shots.take({
        url: model.app.url,
        story: undefined,
        alone: false,
        atOnce: undefined,
        scale: undefined,
        ...wanted,
      });
    }),
  );

export const takeAndKeep = (
  self: SelfOf<typeof FakeAppShape>,
  wanted: Wanted,
) => {
  const keep = (event: ShotEvent) => {
    if (event._tag === 'Listed')
      return self.send({
        _tag: 'Listed',
        stories: event.stories,
        sizes: wanted.sizes,
        all: wanted.story === undefined,
      });
    const { story, size } = event;
    return self.send({
      _tag: 'Pictured',
      story,
      size,
      shot:
        event._tag === 'Taken'
          ? { _tag: 'Taken', file: event.picture, at: Date.now() }
          : { _tag: 'Missed', reason: event.run.failure ?? 'No picture' },
    });
  };
  return Stream.unwrap(
    Effect.map(self.get, ({ model }) =>
      takeInto(self, { ...wanted, folder: shotsFolder(model.app.folder) }),
    ),
  ).pipe(Stream.tap(keep));
};
