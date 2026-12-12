import { View } from '@kestack/kabuki/react';
import { WebPlatformLive } from '../../../pages/index.ts';
import { DocView } from './doc.tsx';
import { Landing } from './landing/landing.tsx';

export const WebPlatformView = View.make(WebPlatformLive, (self) => {
  const { Doc: doc } = self.children;
  if (!doc) return <Landing />;
  return <DocView instance={doc} />;
});
