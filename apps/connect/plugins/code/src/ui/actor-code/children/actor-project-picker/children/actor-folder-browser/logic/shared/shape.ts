import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { FolderListing } from '@kestack/connect-plugin-code/api';

const Busy = Schema.Literals(['none', 'opening', 'creating']);

export const OpenArgs = Schema.Struct({
  key: Schema.String,
  path: Schema.String,
});

export const CreateArgs = Schema.Struct({
  key: Schema.String,
  parent: Schema.String,
  name: Schema.String,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const FolderBrowserShape = Actor.define('FolderBrowser', {
  description:
    'The folders of one Computer, from its home folder down: go into one or up, filter them by name, create one, and open the folder shown as a Project.',
  requires: [ConnectUiHost],
  input: Schema.Struct({ key: Schema.String }),
  props: Schema.Struct({ place: Schema.String, writable: Schema.Boolean }),
  model: {
    key: Schema.String,
    path: Schema.String,
    query: Schema.String,
    listing: Schema.NullOr(FolderListing),
    unlisted: Schema.NullOr(Schema.String),
    naming: Schema.Boolean,
    busy: Busy,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    FolderEntered: asked(
      { path: Schema.String },
      'Show the folders inside this folder, by its full path',
    ),
    QueryChanged: asked(
      { query: Schema.String },
      'Show only the folders whose name holds this text; a leading dot shows hidden ones',
    ),
    NamingOpened: asked(
      {},
      'Show the field that names a new folder inside the one shown',
    ),
    NamingClosed: asked({}, 'Hide the new folder’s field'),
    CreateAsked: asked(
      { name: Schema.String },
      'Create a folder of this name inside the one shown, and go into it',
    ),
    OpenAsked: asked(
      {},
      'Open the folder shown as a Project, to start a new Session in it',
    ),
    BackAsked: asked({}, 'Go back to the Projects'),
    Listed: { listing: FolderListing },
    Unlisted: { why: Schema.String },
    Opened: {
      args: OpenArgs,
      project: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Schema.String),
    },
    Created: {
      listing: Schema.NullOr(FolderListing),
      failed: Schema.NullOr(Schema.String),
    },
  },
  emits: {
    Opened: { key: Schema.String, project: Schema.String },
    WentBack: {},
  },
});
