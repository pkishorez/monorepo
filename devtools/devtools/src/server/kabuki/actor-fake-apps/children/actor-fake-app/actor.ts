import { Effect } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';

import {
  getScenes,
  keepFiles,
  listScenes,
  take,
  takeShots,
} from './effects.js';
import { FakeAppShape } from './shape.js';

type Model = InstanceOf<typeof FakeAppShape>['model'];
type Shot = Model['scenes'][number]['mobile'];

const ABSENT = { _tag: 'Absent' } as const;

const waiting = (shot: Shot | undefined): Shot => ({
  _tag: 'Waiting',
  before:
    shot?._tag === 'Taken'
      ? { file: shot.file, at: shot.at }
      : shot?._tag === 'Waiting'
        ? shot.before
        : null,
});

const settled = (shot: Shot): Shot => {
  if (shot._tag !== 'Waiting') return shot;
  return shot.before === null ? ABSENT : { _tag: 'Taken', ...shot.before };
};

const ended = ({ scenes }: Model, refused: string | null) => ({
  state: { _tag: 'Resting' as const },
  model: {
    refused,
    scenes: scenes.map((scene) => ({
      ...scene,
      mobile: settled(scene.mobile),
      desktop: settled(scene.desktop),
    })),
  },
});

export const FakeApp = FakeAppShape.build({
  init: (running) => ({
    model: { ...running, scenes: [], refused: null },
    state: { _tag: 'Resting' },
  }),
  operations: {
    beginShots: (self, asked) =>
      Effect.asVoid(self.send({ _tag: 'Asked', ...asked })),
    endShots: (self) => Effect.asVoid(self.send({ _tag: 'EndAsked' })),
    getScenes,
    takeShots,
  },
  on: {
    Listed: ({ scenes, sizes, all }, { model }) => {
      const listed = scenes.map((scene) => {
        const before = model.scenes.find(({ id }) => id === scene.id);
        return {
          ...scene,
          mobile: sizes.includes('mobile')
            ? waiting(before?.mobile)
            : (before?.mobile ?? ABSENT),
          desktop: sizes.includes('desktop')
            ? waiting(before?.desktop)
            : (before?.desktop ?? ABSENT),
        };
      });
      if (all) return { model: { scenes: listed, refused: null } };
      const kept = model.scenes.map(
        (scene) => listed.find(({ id }) => id === scene.id) ?? scene,
      );
      const added = listed.filter(
        ({ id }) => !model.scenes.some((scene) => scene.id === id),
      );
      return { model: { scenes: [...kept, ...added], refused: null } };
    },
    NotListed: ({ reason }, { model }) =>
      model.scenes.length === 0 ? { model: { refused: reason } } : {},
    Pictured: ({ scene, size, shot }, { model }) => ({
      model: {
        scenes: model.scenes.map((one) =>
          one.id === scene ? { ...one, [size]: shot } : one,
        ),
      },
    }),
    EndAsked: (_, { model }) => ended(model, null),
  },
  workers: {
    keepFiles: { run: keepFiles },
    listScenes: { run: listScenes },
  },
  states: {
    Resting: {
      on: {
        Asked: ({ scene, alone }) => ({
          state: { _tag: 'Taking', scene, alone },
        }),
        Left: (_, { model }) => ended(model, model.refused),
      },
    },
    Taking: {
      on: {
        Ended: ({ refused }, { model }) => ended(model, refused),
      },
      workers: { take: { run: take } },
    },
  },
});
