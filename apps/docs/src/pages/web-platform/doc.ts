import { Page } from '@kestack/kabuki/routing';
import { Schema } from 'effect';
import { WEB_PLATFORM_CONTENTS, about } from '../shared/content/index.ts';

export const WebPlatformDoc = Page.define({
  path: '/:slug',
  params: { slug: Schema.Literals(WEB_PLATFORM_CONTENTS.slugs) },
  metadata: ({ slug }) => {
    const doc = WEB_PLATFORM_CONTENTS.docOf(slug);
    return about(
      `/web-platform/${slug}`,
      `${doc.title} · web-platform`,
      doc.summary,
    );
  },
});

export const WebPlatformDocLive = WebPlatformDoc.build();
