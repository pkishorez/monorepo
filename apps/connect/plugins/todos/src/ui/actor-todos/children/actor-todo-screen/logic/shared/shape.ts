import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Instance,
  Origins,
  TodosDevice,
  TodosReplica,
} from '../../../../logic/shared/index.ts';

export const DevicePick = Replica.read('DevicePick', {
  uses: [TodosDevice],
  args: Schema.Struct({}),
  query: () => (q) => q.from({ pick: TodosDevice.at().picks }),
});

export const AddArgs = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
});

export const RememberArgs = Schema.Struct({ instance: Schema.String });

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodoScreenShape = Actor.define('TodoScreen', {
  description:
    'The to-dos screen: which Instance’s to-dos show, picked here and remembered on this device, and a new to-do added to it.',
  requires: [PluginLinks, TodosReplica, TodosDevice],
  props: Schema.Struct({
    instances: Schema.Array(Instance),
    origins: Origins,
    savedAt: Schema.NullOr(Schema.Finite),
    heard: Schema.Boolean,
    online: Schema.Boolean,
    pick: Schema.NullOr(Schema.String),
  }),
  model: {
    chosen: Schema.NullOr(Schema.String),
    picking: Schema.Boolean,
    draft: Schema.String,
    adding: Schema.NullOr(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  data: { remembered: DevicePick.result },
  message: {
    PickerOpened: asked(
      {},
      'Show every todos Instance, to pick whose to-dos show',
    ),
    PickerClosed: asked({}, 'Close the Instance picker without picking'),
    Picked: asked(
      { instance: Schema.String },
      'Show the to-dos of this Instance, by `<computer>/<instance>`; this device remembers the pick',
    ),
    Remembered: {},
    Drafted: asked(
      { title: Schema.String },
      'Type the title of the next to-do, without adding it yet',
    ),
    AddAsked: asked(
      {},
      'Add the drafted to-do to the shown Instance; refused while it or this device is offline, or the draft is blank',
    ),
    AddEnded: { title: Schema.String, failed: Schema.NullOr(Schema.String) },
    UpAsked: asked({}, 'Leave the to-dos for the Connect home screen'),
    StatusAsked: asked(
      {},
      'Open the Status Page of the shown Instance, to see why it isn’t running',
    ),
  },
  emits: {
    Upped: {},
    StatusOpened: { computer: Schema.String, instance: Schema.String },
  },
});
