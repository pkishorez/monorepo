import type { Metadata } from '@kestack/kabuki/routing/types';

const SITE = 'https://start.kishore.app';

export const about = (
  path: string,
  title: string,
  description: string,
): Metadata => ({
  title: `${title} · Kabuki Start`,
  description,
  canonical: `${SITE}${path}`,
  openGraph: { title, description, url: `${SITE}${path}`, type: 'website' },
});
