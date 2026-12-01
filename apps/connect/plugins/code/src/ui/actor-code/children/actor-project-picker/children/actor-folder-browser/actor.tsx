import { View } from '@kestack/kabuki/react';
import { FolderBrowserShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const FolderBrowser = FolderBrowserShape.build({
  init,
  on: updates,
  workers,
});

export const FolderBrowserView = View.make(FolderBrowser, (self) => (
  <Body {...self} />
));
