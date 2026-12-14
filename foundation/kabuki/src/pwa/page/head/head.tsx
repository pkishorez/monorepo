// oxlint-disable-next-line typescript/triple-slash-reference -- a package reading this source does not include virtual.d.ts, which declares the module
/// <reference path="../../build/vite/virtual.d.ts" />
import type { ReactNode } from 'react';
import info, { included } from 'virtual:kabuki/pwa/client';
import {
  BUILD_ID_META_NAME,
  BUILT_AT_META_NAME,
  type ClientBuildInfo,
  COMMIT_META_NAME,
} from '../../build/index.ts';
import { splashHead } from './splash.ts';

export interface HeadTags {
  readonly meta: Array<{ readonly name: string; readonly content: string }>;
  readonly links: Array<{
    readonly rel: string;
    readonly href: string;
    readonly sizes?: string;
    readonly media?: string;
  }>;
}

/**
 * The build this page came from.
 *
 * `builtAt` is an ISO 8601 string, so the server and the browser render the
 * same text; format it after mount. Each field is `null` when the build has
 * none (`buildId` while the PWA is off).
 */
export interface PwaVersion {
  readonly buildId: string | null;
  readonly builtAt: string | null;
  readonly commit: string | null;
}

const metaContent = (name: string): string | null =>
  document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ??
  null;

export const pageVersion = (info: ClientBuildInfo): PwaVersion =>
  typeof document === 'undefined'
    ? { buildId: info.buildId, builtAt: info.builtAt, commit: info.commit }
    : {
        buildId: metaContent(BUILD_ID_META_NAME),
        builtAt: metaContent(BUILT_AT_META_NAME),
        commit: metaContent(COMMIT_META_NAME),
      };

const metaOf = (name: string, content: string | null) =>
  content === null ? [] : [{ name, content }];

export const headTags = (
  info: ClientBuildInfo,
  version: PwaVersion,
): HeadTags => {
  const splash = info.splash ? splashHead() : { meta: [], links: [] };
  return {
    meta: [
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: info.title },
      ...splash.meta,
      ...metaOf(BUILD_ID_META_NAME, version.buildId),
      ...metaOf(BUILT_AT_META_NAME, version.builtAt),
      ...metaOf(COMMIT_META_NAME, version.commit),
    ],
    links: [
      { rel: 'manifest', href: info.manifestUrl },
      ...(info.appleTouchIconUrl === null
        ? []
        : [{ rel: 'apple-touch-icon', href: info.appleTouchIconUrl }]),
      ...splash.links,
    ],
  };
};

/**
 * Head tags for the root route: manifest link, Apple icon, and the meta tags
 * for the Build ID, build time and commit.
 *
 * Hydration-safe: in the browser they come from the tags the server rendered.
 */
export const pwaHead = (): HeadTags => headTags(info, pageVersion(info));

/** The build this page came from; see `pageVersion`. */
export const pwaVersion = (): PwaVersion => pageVersion(info);

/** The app's name, as `pwa({ name })` gave it to the manifest. */
export const pwaName = (): string => info.name;

/** Whether this build is a PWA: `false` when it was built with `noPwa()`. */
export const pwaIncluded = (): boolean => included;

/** The manifest link, the Apple icon and title, the Splash if on, and the Build ID tags, for the Document's `head`. */
export function PwaHead(): ReactNode {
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
