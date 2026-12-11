import { View } from '@kestack/kabuki/react';
import { StdToolkitLive } from '../../../pages/index.ts';
import { DocView } from './doc.tsx';
import { Landing } from './landing/landing.tsx';

export const StdToolkitView = View.make(StdToolkitLive, (self) => {
  const { Doc: doc } = self.children;
  if (!doc) return <Landing />;
  return <DocView instance={doc} />;
});
