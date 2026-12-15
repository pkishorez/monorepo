import { View } from '@kestack/kabuki/react';

import { FolderPickerShape, init, updates, workers } from './logic/index.js';
import { Body } from './view/index.js';

export const FolderPicker = FolderPickerShape.build({
  init,
  on: updates,
  workers,
});

export const FolderPickerView = View.make(FolderPicker, (self) => (
  <Body {...self} />
));
