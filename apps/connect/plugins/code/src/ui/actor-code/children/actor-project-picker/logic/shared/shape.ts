import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { FlatInstance, ConnectUiHost } from '@kestack/connect-plugin/ui';
import { CodeReplica, ListedProjects } from '../../../../logic/shared/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ProjectPickerShape = Actor.define('ProjectPicker', {
  description:
    'Where a new Session starts: the Projects of every Computer, each row showing its Computer, or a folder opened on one of them through its folder browser.',
  requires: [ConnectUiHost, CodeReplica],
  props: Schema.Struct({
    instances: Schema.Array(FlatInstance),
    online: Schema.Boolean,
  }),
  model: { browsing: Schema.NullOr(Schema.String) },
  data: { projects: ListedProjects.result },
  message: {
    ProjectChosen: asked(
      { key: Schema.String, project: Schema.String },
      'Start a new Session in this Project, on the code Instance `<computer>/<instance>`',
    ),
    BrowseAsked: asked(
      { key: Schema.String },
      'Browse the folders of this code Instance, by `<computer>/<instance>`, to open one as a Project',
    ),
    Dismissed: asked({}, 'Close the picker without starting anything'),
    BrowseClosed: {},
  },
  emits: {
    Picked: { key: Schema.String, project: Schema.String },
    Abandoned: {},
  },
});
