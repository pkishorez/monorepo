import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  Computer,
  FoldersThere,
  LocalAppsMade,
  NewLocalApp,
} from '../../../../../../../../../replica/index.ts';
import { Connections } from '../../../../../../../../shared/index.ts';
import { Went } from '../../../../../../shared/index.ts';

export const LocalAppsShape = Actor.define('LocalApps', {
  description:
    'The Local Apps of one Computer: those that run there, those made there and not added, and adding one',
  requires: Replica.requires(LocalAppsMade, FoldersThere),
  props: {
    connections: Connections,
    computer: Computer,
    isShown: Schema.Boolean,
  },
  data: { made: LocalAppsMade.data },
  model: { opened: Schema.Int },
  state: { Still: {}, FindingFolder: {} },
  message: {
    Went,
    FolderAsked: Schema.Struct({}).annotate({
      title: 'Add from a folder',
      description:
        'Looks through the folders of this Computer for an App being built there.',
    }),
    FolderDismissed: {},
    FolderChosen: NewLocalApp,
    AddAsked: Schema.Struct(NewLocalApp.fields).annotate({
      title: 'Add a Local App',
      description:
        'Adds an App whose code is in a folder of this Computer, builds it and runs it.',
    }),
    RemoveAsked: Schema.Struct({
      app: Schema.String.annotate({ examples: ['habits-local-x7k2'] }),
    }).annotate({
      title: 'Remove a Local App',
      description:
        'Takes the App off this Computer. Its code and what it kept stay on it.',
    }),
  },
  emits: {
    Went,
    Added: NewLocalApp,
    Removed: { app: Schema.String },
  },
});
