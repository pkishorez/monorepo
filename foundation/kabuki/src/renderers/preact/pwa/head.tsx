/* @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import { pwaHead, pwaIncluded } from '../../../shared/pwa/page/index.ts';

/** The manifest link, the Apple icon and title, the Splash if on, and the Build ID tags, for the Document's `head`. */
export function PwaHead(): ComponentChildren {
  if (!pwaIncluded()) return null;
  const { meta, links } = pwaHead();
  return (
    <>
      {meta.map((tag) => (
        <meta key={tag.name} {...tag} />
      ))}
      {links.map((link) => (
        <link key={link.href} {...link} />
      ))}
    </>
  );
}
