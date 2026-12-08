import { View } from '@kestack/kabuki/react';
import { DuneLive } from '../../../shared/index.ts';
import { DocView } from './doc.tsx';
import { Landing } from './landing/index.ts';

/** dune's place: the landing page when the URL ends here, or a docs page. */
export const DuneView = View.make(DuneLive, (self) => {
  const { Doc: doc } = self.children;
  if (!doc) return <Landing />;
  return <DocView instance={doc} />;
});
