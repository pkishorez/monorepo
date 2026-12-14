import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ComputerPage,
  ComputerPageView,
} from './children/actor-computer-page/index.ts';
import { ComputerListShape, init, updates } from './logic/index.ts';
import { computerPropsOf, openedKeysOf } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const ComputerList = ComputerListShape.build({
  init,
  on: updates,
  children: {
    computer: Actor.child(ComputerPage, {
      each: openedKeysOf,
      input: ({ model }, computer) => ({ account: model.account, computer }),
      props: computerPropsOf,
    }),
  },
});

export const ComputerListView = View.make(ComputerList, (self) => (
  <Body
    {...self}
    computer={self.children.computer.map((page) => (
      <ComputerPageView key={page.address} instance={page} />
    ))}
  />
));
