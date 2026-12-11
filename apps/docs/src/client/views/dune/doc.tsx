import { View } from '@kestack/kabuki/react';
import { DuneDocLive } from '../../../pages/index.ts';
import { DocsPage } from '../shared/index.ts';
import { DUNE } from './articles/index.ts';

export const DocView = View.make(DuneDocLive, ({ props }) => {
  const { slug } = props.params;
  return <DocsPage id="dune" slug={slug} page={DUNE[slug]} />;
});
