import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';
import { TodosReplica } from '../../../../logic/shared/index.ts';

export const AddArgs = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodoScreenShape = Actor.define('TodoScreen', {
  description:
    'One Instance’s to-dos screen: its to-dos as this device saved them, and a new to-do added to it.',
  requires: [PluginLinks, TodosReplica, Navigation],
  input: Schema.Struct({ key: Schema.String }),
  model: {
    key: Schema.String,
    draft: Schema.String,
    adding: Schema.NullOr(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  data: { instances: PluginUi.instances },
  message: {
    Drafted: asked(
      { title: Schema.String },
      'Type the title of the next to-do, without adding it yet',
    ),
    AddAsked: asked(
      {},
      'Add the drafted to-do to this Instance; refused while it or this device is offline, or the draft is blank',
    ),
    AddEnded: { title: Schema.String, failed: Schema.NullOr(Schema.String) },
    UpAsked: asked({}, 'Go back to every todos Instance'),
    StatusAsked: asked(
      {},
      'Open this Instance’s Status Page, to see why it isn’t running',
    ),
  },
});
