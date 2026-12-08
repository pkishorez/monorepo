import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { AuthorPage } from '../logic/shared/index.ts';
import { Author, AuthorView } from './actor-author/index.ts';

export const AuthorPageLive = AuthorPage.build({
  children: { author: Actor.child(Author, {}) },
});

export const AuthorPageView = View.make(AuthorPageLive, ({ children }) => (
  <AuthorView instance={children.author} />
));
