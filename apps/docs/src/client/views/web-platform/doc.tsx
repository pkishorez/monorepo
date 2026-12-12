import { View } from '@kestack/kabuki/react';
import { WebPlatformDocLive } from '../../../pages/index.ts';
import { DocsPage } from '../shared/index.ts';
import { WEB_PLATFORM } from './articles/index.ts';

export const DocView = View.make(WebPlatformDocLive, ({ props }) => {
  const { slug } = props.params;
  return <DocsPage id="web-platform" slug={slug} page={WEB_PLATFORM[slug]} />;
});
