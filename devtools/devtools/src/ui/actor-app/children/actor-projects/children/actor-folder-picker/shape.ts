import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Folders } from '../../../../../replica/index.js';

export const FolderPickerShape = Actor.define('FolderPicker', {
  description:
    'The folders of this computer, from the home folder down, to open the top folder of a git repository',
  requires: [Folders],
  data: { folders: Folders.data },
  props: {
    opening: Schema.Boolean,
    refused: Schema.NullOr(Schema.String),
    hidden: Schema.Boolean,
  },
  model: {
    path: Schema.String,
    filter: Schema.String,
    active: Schema.NullOr(Schema.String),
  },
  message: {
    FolderEntered: Schema.Struct({
      path: Schema.String.annotate({ examples: ['~/code', '/Users'] }),
    }).annotate({
      title: 'Go to a folder',
      description:
        'Shows the folders in a folder, by its full path or one that starts with ~, and clears the filter',
    }),
    FilterChanged: Schema.Struct({
      filter: Schema.String.annotate({ examples: ['code', ''] }),
    }).annotate({
      title: 'Filter folders',
      description:
        'Shows only the folders here whose name holds this text, in any case',
    }),
    FolderPointed: Schema.Struct({
      path: Schema.String.annotate({ examples: ['~/code/kestack'] }),
    }).annotate({
      title: 'Highlight a folder',
      description:
        'Marks a folder shown here as the one Enter goes into, as the arrow keys and the pointer do',
    }),
    HiddenShown: Schema.Struct({
      shown: Schema.Boolean.annotate({ examples: [true, false] }),
    }).annotate({
      title: 'Show hidden folders',
      description:
        'Shows or hides the folders whose name starts with a dot, until DevTools reloads',
    }),
    OpenAsked: Schema.Struct({}).annotate({
      title: 'Open',
      description:
        'Adds the repository shown as a Project; does nothing unless the folder shown is the top folder of a git repository',
    }),
  },
  emits: {
    Opened: { folder: Schema.String },
    HiddenShown: { shown: Schema.Boolean },
  },
});
