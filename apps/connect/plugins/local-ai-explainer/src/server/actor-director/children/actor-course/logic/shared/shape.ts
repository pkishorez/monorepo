import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CatalogItem } from '../../../../../../actions.ts';
import { Log } from '../../../../capabilities/log/contract/index.ts';
import { Studio } from '../../../../../services/studio/contract/index.ts';
import { Write } from '../../../../logic/shared/index.ts';

export const CourseShape = Actor.define('Course', {
  description:
    'One series, from queued to ready: the one writer of its row, which renders only while its Director gives it the turn',
  requires: [Studio, Log],
  input: { row: CatalogItem, write: Write },
  props: { turn: Schema.Boolean },
  model: { row: CatalogItem, write: Write },
  state: {
    Queued: {},
    Planning: {},
    Rendering: { lesson: Schema.Number },
    Ready: {},
    Failed: { why: Schema.String },
  },
  message: {
    Started: {},
    Planned: {
      sources: CatalogItem.fields.sources,
      lessons: CatalogItem.fields.lessons,
    },
    Progressed: { line: Schema.String },
    LessonStarted: { lesson: Schema.Number, of: Schema.Number },
    LessonRendered: { lesson: Schema.Number, url: Schema.String },
    Finished: {},
    Stopped: { why: Schema.String },
    Retried: Schema.Struct({}).annotate({
      description:
        'Queue a failed series again, from its first lesson not yet rendered.',
    }),
    Marked: Schema.Struct({
      lesson: Schema.Int,
      done: Schema.Boolean,
    }).annotate({
      description:
        'Mark one rendered lesson watched or not; a lesson not yet rendered stays as it is.',
    }),
  },
  emits: { Needed: { at: Schema.Finite }, Released: {} },
  operations: {
    retry: { args: {}, result: CatalogItem, error: Schema.Never },
    mark: {
      args: { lesson: Schema.Int, done: Schema.Boolean },
      result: Schema.NullOr(CatalogItem),
      error: Schema.Never,
    },
  },
});
