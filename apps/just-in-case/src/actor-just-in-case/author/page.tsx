import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { AuthorPage, PeoplePage } from '../logic/shared/index.ts';
import { Author, AuthorView, sectionOf } from './actor-author/index.ts';

export const PeoplePageLive = PeoplePage.build();

export const AuthorPageLive = AuthorPage.build({
  pages: { People: PeoplePageLive },
  children: {
    author: Actor.child(Author, {
      props: ({ props }) => ({ section: sectionOf(props.route) }),
    }),
  },
});

export const AuthorPageView = View.make(AuthorPageLive, ({ children }) => (
  <AuthorView instance={children.author} />
));
