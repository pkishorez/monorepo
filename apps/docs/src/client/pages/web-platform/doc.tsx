import { View } from '@kestack/kabuki/react';
import { WebPlatformDocLive } from '../../../shared/index.ts';
import { DocsPage } from '../../components/index.ts';
import { WEB_PLATFORM } from '../../docs/index.ts';

/** One of web-platform's docs pages, by its slug. */
export const DocView = View.make(WebPlatformDocLive, ({ props }) => {
  const { slug } = props.params;
  return <DocsPage id="web-platform" slug={slug} page={WEB_PLATFORM[slug]} />;
});
