import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { CustomListShape, init, updates, workers } from './logic/index.ts';
import { Body, CustomNested } from './view/index.ts';

export const CustomList = CustomListShape.build({
  init,
  on: updates,
  workers,
  data: { saved: readSaved },
});

export const CustomListView = View.make(CustomList, (self) => (
  <Body {...self} />
));

export const CustomListNestedView = View.make(CustomList, (self) => (
  <CustomNested {...self} />
));
