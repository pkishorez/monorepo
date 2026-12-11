import { View } from '@kestack/kabuki/react';
import { DuneLive } from '../../../pages/index.ts';
import { DocView } from './doc.tsx';
import { Landing } from './landing/index.ts';

export const DuneView = View.make(DuneLive, (self) => {
  const { Doc: doc } = self.children;
  if (!doc) return <Landing />;
  return <DocView instance={doc} />;
});
