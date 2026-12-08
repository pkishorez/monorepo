import { Schema } from 'effect';
import { Page, Router } from '@kestack/kabuki/routing';

export const AuthorPage = Page.define({
  path: '/',
  metadata: { title: 'Just in Case' },
});

export const EnvelopePage = Page.define({
  path: '/for/:link',
  params: { link: Schema.String },
  metadata: { title: 'A letter for you · Just in Case', robots: 'noindex' },
});

export const JustInCaseShape = Page.define({
  render: 'client',
  metadata: {
    title: 'Just in Case',
    description:
      'Letters to the people you love, kept sealed while you keep visiting, and opened for them if you stop.',
  },
  pages: { Author: AuthorPage, Envelope: EnvelopePage },
  message: {
    LinkFollowed: Schema.Struct({ link: Schema.String }).annotate({
      description:
        'Open a letter’s link in this tab, as the person it was written to does: the part after /for/',
    }),
  },
});

export const router = Router.define(JustInCaseShape, {
  notFound: { title: 'Not found · Just in Case', robots: 'noindex' },
});
