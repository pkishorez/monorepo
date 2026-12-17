import { pwaHead, pwaIncluded } from '../../../shared/pwa/page/index.ts';
import { htmlOf } from '../../../shared/start/app/index.ts';

/** The manifest link, the Apple icon and title, the Splash if on, and the Build ID tags, as HTML for the Document's `<head>`. */
export const pwaHeadHtml = (): string => {
  if (!pwaIncluded()) return '';
  const { meta, links } = pwaHead();
  return htmlOf([
    ...meta.map((attributes) => ({ tag: 'meta' as const, attributes })),
    ...links.map((attributes) => ({ tag: 'link' as const, attributes })),
  ]);
};
