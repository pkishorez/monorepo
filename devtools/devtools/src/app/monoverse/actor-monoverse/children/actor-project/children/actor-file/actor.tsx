import { View } from '@kestack/kabuki/react';

import { ReadFile, keeping } from '../../../../../replica/index.js';
import { FileShape, fileArgs, init, updates } from './logic/index.js';
import { Body } from './view/index.js';

export const File = FileShape.build({
  init,
  on: updates,
  data: { file: keeping(ReadFile, fileArgs) },
});

export const FileView = View.make(File, (self) => <Body {...self} />);
