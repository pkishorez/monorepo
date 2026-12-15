import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';

import { ReadProjects } from '../../replica/index.js';
import type { MonoverseShape, Place, Where } from './shared/index.js';

const top: Where = {
  package: null,
  branch: null,
  base: null,
  mode: 'files',
  file: null,
  shots: false,
};

const moved = (place: Place) => ({
  model: { place },
  emit: { _tag: 'Moved' as const, ...place },
});

const samePlace = (one: Place, other: Place) =>
  (Object.keys(one) as ReadonlyArray<keyof Place>).every(
    (part) => one[part] === other[part],
  );

export const init: InitOf<typeof MonoverseShape> = (place) => ({
  model: { place, picked: null },
});

export const updates: UpdatesOf<typeof MonoverseShape> = {
  ListAsked: () => ({ command: ReadProjects.refresh({}) }),
  Picked: ({ project }) => {
    const { model, emit } = moved({ project: project.id, ...top });
    return {
      model: { ...model, picked: project },
      emit,
      command: ReadProjects.refresh({}),
    };
  },
  ProjectLeft: () => moved({ project: null, ...top }),
  Moved: ({ _tag, ...where }, { model }) =>
    moved({ project: model.place.project, ...where }),
  Followed: ({ place }, { model }) =>
    samePlace(place, model.place) ? {} : { model: { place } },
};
