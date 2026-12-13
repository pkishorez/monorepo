import { View } from '@kestack/kabuki/react';
import {
  AskedKeys,
  AskedModels,
  AskedProviders,
  ComputerPageShape,
  init,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const ComputerPage = ComputerPageShape.build({
  init,
  on: updates,
  data: {
    providers: AskedProviders.follow(({ model }) => ({
      account: model.account,
      computer: model.computer,
    })),
    models: AskedModels.follow(({ model }) => ({
      account: model.account,
      computer: model.computer,
    })),
    keys: AskedKeys.follow(({ model }) => ({
      account: model.account,
      computer: model.computer,
    })),
  },
});

export const ComputerPageView = View.make(ComputerPage, (self) => (
  <Body {...self} />
));
