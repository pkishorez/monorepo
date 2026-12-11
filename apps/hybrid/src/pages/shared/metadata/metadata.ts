import type { Metadata } from '@kestack/kabuki/routing/types';

const SITE = 'https://hybrid.kishore.app';

export const about = (
  path: string,
  title: string,
  description: string,
): Metadata => ({
  title: `${title} · Hybrid`,
  description,
  canonical: `${SITE}${path}`,
  openGraph: { title, description, url: `${SITE}${path}`, type: 'website' },
});
