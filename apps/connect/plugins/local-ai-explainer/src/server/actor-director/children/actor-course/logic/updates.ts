import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { type CatalogItem, patchFor } from '../../../../../actions.ts';
import type { CourseShape } from './shared/index.ts';

type Row = CatalogItem;

const stateOf = (row: Row) => {
  switch (row.state) {
    case 'queued':
      return { _tag: 'Queued' } as const;
    case 'working':
      return { _tag: 'Planning' } as const;
    case 'ready':
      return { _tag: 'Ready' } as const;
    case 'failed':
      return { _tag: 'Failed', why: row.progress } as const;
  }
};

export const init: InitOf<typeof CourseShape> = ({ row, write }) => ({
  model: { row, write },
  state: stateOf(row),
});

export const marked: UpdatesOf<typeof CourseShape> = {
  Marked: ({ lesson, done }, { model }) => {
    const patch = patchFor(model.row, {
      _tag: 'Mark',
      id: model.row.id,
      lesson,
      done,
    });
    return patch ? { model: { row: { ...model.row, ...patch } } } : {};
  },
};

export const queued: UpdatesOf<typeof CourseShape, 'Queued'> = {
  Started: (_, { model }) => ({
    model: {
      row: {
        ...model.row,
        state: 'working',
        progress: 'Researching and writing the script',
      },
    },
    state: { _tag: 'Planning' },
  }),
};

const working = {
  Planned: ({ sources, lessons }, { model }) => ({
    model: { row: { ...model.row, sources, lessons } },
  }),
  Progressed: ({ line }, { model }) =>
    model.row.progress === line
      ? {}
      : { model: { row: { ...model.row, progress: line } } },
  LessonStarted: ({ lesson, of }, { model }) => ({
    model: {
      row: {
        ...model.row,
        progress: 'Lesson ' + (lesson + 1) + ' of ' + of + ' · starting',
      },
    },
    state: { _tag: 'Rendering', lesson },
  }),
  LessonRendered: ({ lesson, url }, { model }) => ({
    model: {
      row: {
        ...model.row,
        lessons: model.row.lessons.map((each, i) =>
          i === lesson ? { ...each, url } : each,
        ),
      },
    },
  }),
  Finished: (_, { model }) => ({
    model: {
      row: { ...model.row, state: 'ready', progress: 'Ready to watch' },
    },
    state: { _tag: 'Ready' },
    emit: { _tag: 'Released' },
  }),
  Stopped: ({ why }, { model }) => ({
    model: { row: { ...model.row, state: 'failed', progress: why } },
    state: { _tag: 'Failed', why },
    emit: { _tag: 'Released' },
  }),
} satisfies UpdatesOf<typeof CourseShape, 'Planning'> &
  UpdatesOf<typeof CourseShape, 'Rendering'>;

export const planning: UpdatesOf<typeof CourseShape, 'Planning'> = working;

export const rendering: UpdatesOf<typeof CourseShape, 'Rendering'> = working;

export const failed: UpdatesOf<typeof CourseShape, 'Failed'> = {
  Retried: (_, { model }) => ({
    model: { row: { ...model.row, state: 'queued', progress: 'Queued' } },
    state: { _tag: 'Queued' },
    emit: { _tag: 'Needed', at: model.row.createdAt },
  }),
};
