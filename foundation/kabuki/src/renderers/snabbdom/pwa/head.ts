import type { VNode } from 'snabbdom';
import { h } from 'snabbdom/build/h.js';
import { pwaHead, pwaIncluded } from '../../../shared/pwa/page/index.ts';

/** The manifest link, the Apple icon and title, the Splash if on, and the Build ID tags, for the Document's `head`. */
export const pwaTags = (): Array<VNode> => {
  if (!pwaIncluded()) return [];
  const { meta, links } = pwaHead();
  return [
    ...meta.map((attrs) => h('meta', { attrs: { ...attrs } })),
    ...links.map((attrs) => h('link', { attrs: { ...attrs } })),
  ];
};
