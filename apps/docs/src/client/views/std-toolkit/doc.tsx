import { View } from '@kestack/kabuki/react';
import { StdToolkitDocLive } from '../../../pages/index.ts';
import { DocsPage } from '../shared/index.ts';
import { STD_TOOLKIT } from './articles/index.ts';

export const DocView = View.make(StdToolkitDocLive, ({ props }) => {
  const { slug } = props.params;
  return <DocsPage id="std-toolkit" slug={slug} page={STD_TOOLKIT[slug]} />;
});
