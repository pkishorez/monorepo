import { View } from '@kestack/kabuki/react';
import { Folders } from '../../../../../replica/index.js';
import { openableOf } from './shared/index.js';
import { FolderPickerShape } from './shape.js';
import { Body } from './view/index.js';

export const FolderPicker = FolderPickerShape.build({
  init: () => ({ model: { path: '~', filter: '', active: null } }),
  on: {
    FolderEntered: ({ path }) => ({
      model: { path, filter: '', active: null },
    }),
    FilterChanged: ({ filter }) => ({ model: { filter, active: null } }),
    FolderPointed: ({ path }) => ({ model: { active: path } }),
    HiddenShown: ({ shown }) => ({ emit: { _tag: 'HiddenShown', shown } }),
    OpenAsked: (_, self) => {
      const folder = openableOf(self);
      return folder === null || self.props.opening
        ? {}
        : { emit: { _tag: 'Opened', folder } };
    },
  },
  data: { folders: Folders.read(({ model }) => ({ path: model.path })) },
});

export const FolderPickerView = View.make(FolderPicker, (self) => (
  <Body {...self} />
));
