import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Habit } from '@kestack/connect-plugin-habits/api';

export const Flip = Schema.Struct({
  done: Schema.Boolean,
  settled: Schema.Boolean,
  count: Schema.Finite,
});

export const AddArgs = Schema.Struct({ name: Schema.String });

export const MarkArgs = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  day: Schema.String,
  done: Schema.Boolean,
  today: Schema.String,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const HabitListShape = Actor.define('HabitList', {
  description:
    'Every habit with its last fourteen days to tick off, shown ticked as soon as pressed, and a new habit added.',
  requires: [InstanceApi, ConnectUiHost, Navigation],
  props: Schema.Struct({
    habits: Schema.Array(Habit),
    count: Schema.Finite,
    today: Schema.String,
  }),
  model: {
    draft: Schema.String,
    flips: Schema.Record(Schema.String, Flip),
  },
  message: {
    Drafted: asked(
      { name: Schema.String },
      'Type the name of a new habit, without adding it yet',
    ),
    AddAsked: asked(
      {},
      'Add the drafted habit and empty the field; a blank name adds nothing',
    ),
    AddEnded: { name: Schema.String, added: Schema.Boolean },
    DayToggled: asked(
      { id: Schema.String, day: Schema.String },
      'Tick a habit off on one day, or clear the tick; a day still being saved takes no second press',
    ),
    MarkEnded: {
      id: Schema.String,
      day: Schema.String,
      done: Schema.Boolean,
      marked: Schema.Boolean,
    },
    HabitOpened: asked(
      { id: Schema.String },
      'Open the page of one habit, with its streaks and its last twelve weeks',
    ),
  },
});
