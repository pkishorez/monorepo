import { View } from '@kestack/kabuki/react';
import { DuneDocLive } from '../../../shared/index.ts';
import { DocsPage } from '../../components/index.ts';
import { DUNE } from '../../docs/index.ts';

/** One of dune's docs pages, by its slug. */
export const DocView = View.make(DuneDocLive, ({ props }) => {
  const { slug } = props.params;
  return <DocsPage id="dune" slug={slug} page={DUNE[slug]} />;
});
