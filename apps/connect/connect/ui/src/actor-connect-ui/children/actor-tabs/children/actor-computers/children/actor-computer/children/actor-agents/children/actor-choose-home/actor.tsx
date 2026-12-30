import { View } from '@kestack/kabuki/react';
import { FoldersThere } from '../../../../../../../../../../../replica/index.ts';
import { ChooseHomeShape } from './shape.ts';
import { Body } from './view/index.ts';

const NOWHERE = { address: '', key: '' };

export const ChooseHome = ChooseHomeShape.build({
  init: () => ({ model: { path: null } }),
  data: {
    folders: FoldersThere.read(({ props, model }) => ({
      ...(props.reach ?? NOWHERE),
      path: model.path,
      lookingFor: 'Agents' as const,
    })),
  },
  on: {
    FolderEntered: ({ path }) => ({ model: { path } }),
    HomePicked: ({ folder, kind }) => ({
      emit: { _tag: 'Chosen', folder, kind },
    }),
  },
});

export const ChooseHomeView = View.make(ChooseHome, (self) => (
  <Body {...self} />
));
