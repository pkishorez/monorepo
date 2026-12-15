import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';

import { add } from './commands.js';
import { walk } from './selectors.js';
import {
  absolute,
  sameSegments,
  type FolderPickerShape,
  type Model,
} from './shared/index.js';

const at = (model: Model, segments: ReadonlyArray<string>, query = '') => ({
  model: {
    segments,
    query,
    problem: null,
    ...(sameSegments(segments, model.segments) ? {} : { listing: null }),
  },
});

export const init: InitOf<typeof FolderPickerShape> = () => ({
  model: {
    home: null,
    segments: [],
    query: '',
    listing: null,
    adding: null,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof FolderPickerShape> = {
  Typed: ({ query }, { model }) => {
    const gone = walk(model.segments, query, model.home);
    return gone === null
      ? { model: { query, problem: null } }
      : at(model, gone.segments, gone.query);
  },
  Entered: ({ name }, { model }) => at(model, [...model.segments, name]),
  WentUp: (_, { model }) => at(model, model.segments.slice(0, -1)),
  Chose: (_, { model }) => {
    if (model.adding !== null || model.home === null) return {};
    const path = absolute(model.home, model.segments);
    return { model: { adding: path, problem: null }, command: add({ path }) };
  },
  Dismissed: () => ({ emit: { _tag: 'Dismissed' } }),
  Loaded: ({ segments, home, listing }, { model }) => ({
    model: {
      home: home ?? model.home,
      ...(sameSegments(segments, model.segments) ? { listing } : {}),
    },
  }),
  Added: ({ project }) => ({ emit: { _tag: 'Added', project } }),
  AddRefused: ({ problem }) => ({ model: { adding: null, problem } }),
};
