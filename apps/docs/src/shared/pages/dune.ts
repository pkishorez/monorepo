import { Page } from '@kestack/kabuki/routing';
import { Schema } from 'effect';
import { DUNE_CONTENTS, about, packageOf } from '../content/index.ts';

/*
 * dune: its landing page when the URL ends at /dune, every part of it
 * drawn through dune itself, or one of its docs pages under it, by slug.
 * Only the slugs in the table of contents read.
 */

export const DuneDoc = Page.define({
  path: '/:slug',
  params: { slug: Schema.Literals(DUNE_CONTENTS.slugs) },
  metadata: ({ slug }) => {
    const doc = DUNE_CONTENTS.docOf(slug);
    return about(`/dune/${slug}`, `${doc.title} · dune`, doc.summary);
  },
});

export const DuneDocLive = DuneDoc.build();

export const Dune = Page.define({
  path: '/dune',
  metadata: about('/dune', 'dune', packageOf('dune').pitch),
  pages: { Doc: DuneDoc },
});

export const DuneLive = Dune.build({ pages: { Doc: DuneDocLive } });
