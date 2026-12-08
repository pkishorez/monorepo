import { Schema } from 'effect';
import { Page, Router } from '@kestack/kabuki/routing';

export const PeoplePage = Page.define({
  path: '/people',
  metadata: { title: 'People · Just in Case' },
});

export const AuthorPage = Page.define({
  path: '/',
  metadata: { title: 'Just in Case' },
  pages: { People: PeoplePage },
});

export const EnvelopePage = Page.define({
  path: '/for/:link',
  params: { link: Schema.String },
  metadata: { title: 'A letter for you · Just in Case', robots: 'noindex' },
});

export const ProfilePage = Page.define({
  path: '/:handle',
  params: { handle: Schema.String.check(Schema.isPattern(/^@[a-z0-9-]+$/)) },
  metadata: { title: 'Public letters · Just in Case' },
});

export const JustInCaseShape = Page.define({
  render: 'client',
  metadata: {
    title: 'Just in Case',
    description:
      'Letters to the people you love, sealed until the day you choose: by a private link, or on your public page.',
  },
  pages: { Author: AuthorPage, Envelope: EnvelopePage, Profile: ProfilePage },
  message: {
    LinkFollowed: Schema.Struct({ link: Schema.String }).annotate({
      description:
        'Open a letter’s link in this tab, as the person it was written to does: the part after /for/',
    }),
    PageFollowed: Schema.Struct({ handle: Schema.String }).annotate({
      description:
        'Open an author’s public page in this tab, as anyone may: their handle, the part after /@',
    }),
  },
});

export const router = Router.define(JustInCaseShape, {
  notFound: { title: 'Not found · Just in Case', robots: 'noindex' },
});
