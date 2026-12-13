import {
  CourseShape,
  failed,
  init,
  marked,
  operations,
  planning,
  queued,
  rendering,
  workers,
} from './logic/index.ts';

export const Course = CourseShape.build({
  init,
  operations,
  workers,
  on: marked,
  states: {
    Queued: { on: queued },
    Planning: { on: planning },
    Rendering: { on: rendering },
    Ready: {},
    Failed: { on: failed },
  },
});
