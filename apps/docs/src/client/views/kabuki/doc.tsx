import { View } from '@kestack/kabuki/react';
import { DocLive } from '../../../pages/index.ts';
import { DocsPage } from '../shared/index.ts';
import { KABUKI } from './articles/index.ts';

export const DocView = View.make(DocLive, ({ props }) => {
  const { slug } = props.params;
  return <DocsPage id="kabuki" slug={slug} page={KABUKI[slug]} />;
});
