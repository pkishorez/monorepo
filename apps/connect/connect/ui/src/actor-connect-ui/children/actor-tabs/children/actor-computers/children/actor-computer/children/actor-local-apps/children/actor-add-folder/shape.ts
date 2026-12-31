import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  FoldersThere,
  NewLocalApp,
} from '../../../../../../../../../../../replica/index.ts';

const Found = Schema.Struct(NewLocalApp.fields).annotate({
  examples: [
    {
      folder: '/Users/ada/local-apps/habits',
      app: {
        id: 'habits',
        name: 'Habits',
        icon: 'sprout',
        description: 'What you keep doing',
      },
    },
  ],
});

export const AddFolderShape = Actor.define('AddFolder', {
  description:
    'The folders of one Computer, from the home folder down, those that hold an App first, to add one as a Local App',
  requires: Replica.requires(FoldersThere),
  props: {
    computer: Schema.String,
    reach: Schema.NullOr(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
    added: Schema.Array(
      Schema.Struct({ folder: Schema.String, isRunning: Schema.Boolean }),
    ),
  },
  data: { folders: FoldersThere.data },
  model: { path: Schema.NullOr(Schema.String) },
  state: {
    Choosing: {},
    Asking: { found: Found },
  },
  message: {
    FolderEntered: Schema.Struct({
      path: Schema.String.annotate({ examples: ['/Users/ada/local-apps'] }),
    }).annotate({
      title: 'Go to a folder',
      description: 'Shows the folders in a folder, by its whole path.',
    }),
    AppPicked: Schema.Struct({ found: Found }).annotate({
      title: 'Pick an App',
      description: 'Shows the App in a folder, before it is added.',
    }),
    BackAsked: Schema.Struct({}).annotate({
      title: 'Back to the folders',
      description: 'Goes back to choose another folder.',
    }),
    AddAsked: Schema.Struct({}).annotate({
      title: 'Add',
      description: 'Adds the App to this Computer alone, and builds it.',
    }),
  },
  emits: { Chosen: NewLocalApp },
});
