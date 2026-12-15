import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';

import {
  FolderPicker,
  FolderPickerView,
} from './children/actor-folder-picker/index.js';
import { ProjectListShape, init, updates } from './logic/index.js';
import { Body } from './view/index.js';

export const ProjectList = ProjectListShape.build({
  init,
  on: updates,
  children: {
    folders: Actor.child(FolderPicker, {
      while: ({ model }) => model.adding,
      emits: {
        Added: ({ project }) => ({ _tag: 'FolderAdded', project }),
        Dismissed: () => ({ _tag: 'FolderLeft' }),
      },
    }),
  },
});

export const ProjectListView = View.make(ProjectList, (self) => (
  <Body
    {...self}
    folders={
      self.children.folders === undefined ? null : (
        <FolderPickerView instance={self.children.folders} />
      )
    }
  />
));
