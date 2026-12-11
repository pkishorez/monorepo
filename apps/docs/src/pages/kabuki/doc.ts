import { Page } from '@kestack/kabuki/routing';
import { Schema } from 'effect';
import { KABUKI_CONTENTS, about } from '../shared/content/index.ts';

export const Doc = Page.define({
  path: '/:slug',
  params: { slug: Schema.Literals(KABUKI_CONTENTS.slugs) },
  metadata: ({ slug }) => {
    const doc = KABUKI_CONTENTS.docOf(slug);
    return about(`/kabuki/${slug}`, `${doc.title} · kabuki`, doc.summary);
  },
});

export const DocLive = Doc.build();
