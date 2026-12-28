import { View } from '@kestack/kabuki/react';
import { FoldersThere } from '../../../../../../../../../replica/index.ts';
import { AddLocalAppShape } from './shape.ts';
import { newApp } from './shared/index.ts';
import { Body } from './view/index.ts';

const NOWHERE = { address: '', key: '' };

export const AddLocalApp = AddLocalAppShape.build({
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
        AppPicked: ({ found }) => ({
          state: { _tag: 'Naming', found, name: found.name },
        }),
      },
    },
    Naming: {
      on: {
        NameTyped: ({ name }, { state }) => ({ state: { ...state, name } }),
        BackAsked: () => ({ state: { _tag: 'Choosing' } }),
        AddAsked: (_, { state }) => ({
          emit: { _tag: 'Chosen', ...newApp(state) },
        }),
      },
    },
  },
});

export const AddLocalAppView = View.make(AddLocalApp, (self) => (
  <Body {...self} />
));
