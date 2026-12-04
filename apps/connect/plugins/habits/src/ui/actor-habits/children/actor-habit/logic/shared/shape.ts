import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { Habit } from '@kestack/connect-plugin-habits/api';

export const ConfirmArgs = Schema.Struct({ name: Schema.String });

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const HabitShape = Actor.define('Habit', {
  description:
    'One habit: its current and longest streaks, its last twelve weeks, and renaming or deleting it.',
  requires: [ConnectUiHost, Navigation],
  input: Schema.Struct({ id: Schema.String }),
  props: Schema.Struct({
    habit: Schema.NullOr(Habit),
    today: Schema.String,
  }),
  model: {
    id: Schema.String,
    editing: Schema.NullOr(Schema.String),
  },
  message: {
    BackAsked: asked({}, 'Go back to every habit'),
    RenameOpened: asked({}, 'Open the name of this habit to change it'),
    NameTyped: asked(
      { name: Schema.String },
      'Type a new name for this habit, without saving it yet',
    ),
    RenameCancelled: asked({}, 'Close the name, keeping it as it was'),
    RenameAsked: asked(
      {},
      'Save the name typed; a blank name, or the same one, only closes it',
    ),
    RemoveAsked: asked(
      {},
      'Delete this habit and every day ticked off, on every device, once the person confirms',
    ),
    RemoveAnswered: { name: Schema.String, sure: Schema.Boolean },
  },
  emits: {
    Renamed: { id: Schema.String, name: Schema.String },
    RemoveConfirmed: { id: Schema.String, name: Schema.String },
  },
});
