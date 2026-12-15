import { View } from '@kestack/kabuki/react';
import {
  AskedKeys,
  AskedModels,
  AskedProviders,
} from '../../../../../../../../../replica/index.ts';
import { ComputerPageShape, init, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const ComputerPage = ComputerPageShape.build({
  init,
  on: updates,
  data: {
    providers: AskedProviders.read(({ model }) => ({
      account: model.account,
      computer: model.computer,
    })),
    models: AskedModels.read(({ model }) => ({
      account: model.account,
      computer: model.computer,
    })),
    keys: AskedKeys.read(({ model }) => ({
      account: model.account,
      computer: model.computer,
    })),
  },
});

export const ComputerPageView = View.make(ComputerPage, (self) => (
  <Body {...self} />
));
