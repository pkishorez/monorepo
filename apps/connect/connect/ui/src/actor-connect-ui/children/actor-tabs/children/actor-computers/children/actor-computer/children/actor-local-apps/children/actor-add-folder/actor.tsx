import { View } from '@kestack/kabuki/react';
import { FoldersThere } from '../../../../../../../../../../../replica/index.ts';
import { AddFolderShape } from './shape.ts';
import { Body } from './view/index.ts';

const NOWHERE = { address: '', key: '' };

export const AddFolder = AddFolderShape.build({
  init: () => ({ model: { path: null }, state: { _tag: 'Choosing' } }),
  data: {
    folders: FoldersThere.read(({ props, model }) => ({
      ...(props.reach ?? NOWHERE),
      path: model.path,
      lookingFor: 'Apps' as const,
    })),
  },
  states: {
    Choosing: {
      on: {
        FolderEntered: ({ path }) => ({ model: { path } }),
        AppPicked: ({ found }) => ({ state: { _tag: 'Asking', found } }),
      },
    },
    Asking: {
      on: {
        BackAsked: () => ({ state: { _tag: 'Choosing' } }),
        AddAsked: (_, { state }) => ({
          emit: { _tag: 'Chosen', ...state.found },
        }),
      },
    },
  },
});

export const AddFolderView = View.make(AddFolder, (self) => <Body {...self} />);
