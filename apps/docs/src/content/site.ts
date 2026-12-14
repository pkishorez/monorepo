import type { Metadata } from '@kestack/kabuki/next/routing/types';

const SITE = 'https://docs.kishore.app';

export const MONOREPO = 'https://github.com/pkishorez/monorepo';

export const NAME = 'ke stack';

export const about = (
  path: string,
  title: string,
  description: string,
): Metadata => ({
  title: `${title} · ${NAME}`,
  description,
  canonical: `${SITE}${path}`,
  openGraph: {
    title,
    description,
    url: `${SITE}${path}`,
    type: 'website',
  },
});
