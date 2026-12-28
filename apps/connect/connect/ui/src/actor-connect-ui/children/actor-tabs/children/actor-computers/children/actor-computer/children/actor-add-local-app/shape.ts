import { Schema } from 'effect';
import type { FolderList } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  FoldersThere,
  NewLocalApp,
} from '../../../../../../../../../replica/index.ts';

export const AppFound = Schema.Struct({
  folder: Schema.String,
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  buildsWith: Schema.String,
  output: Schema.String,
}).annotate({
  examples: [
    {
      folder: '/Users/ada/local-apps/habits',
      id: 'habits',
      name: 'Habits',
      icon: 'sprout',
      description: 'What you keep doing',
      buildsWith: 'pnpm run build',
      output: 'dist',
    },
  ],
});

export const AddLocalAppShape = Actor.define('AddLocalApp', {
  description:
    'The folders of one Computer, from the home folder down, those that hold an App first, to add one as a Local App',
  requires: Replica.requires(FoldersThere),
  props: {
    computer: Schema.String,
    reach: Schema.NullOr(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
    added: Schema.Array(Schema.String),
  },
  data: { folders: FoldersThere.data },
  model: { path: Schema.NullOr(Schema.String) },
  state: {
    Choosing: {},
    Naming: { found: AppFound, name: Schema.String },
  },
  message: {
    FolderEntered: Schema.Struct({
      path: Schema.String.annotate({ examples: ['/Users/ada/local-apps'] }),
    }).annotate({
      title: 'Go to a folder',
      description: 'Shows the folders in a folder, by its whole path.',
    }),
    AppPicked: Schema.Struct({ found: AppFound }).annotate({
      title: 'Pick an App',
      description: 'Shows how the App in a folder builds, before it is added.',
    }),
    NameTyped: {
      name: Schema.String.annotate({ examples: ['Habits', ' '] }),
    },
    BackAsked: Schema.Struct({}).annotate({
      title: 'Back to the folders',
      description: 'Goes back to choose another folder.',
    }),
    AddAsked: Schema.Struct({}).annotate({
      title: 'Add and build',
      description: 'Adds the App to this Computer alone, and builds it.',
    }),
  },
  emits: { Chosen: NewLocalApp },
});

export type { FolderList };
