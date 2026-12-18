import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Navigation, Router } from '@kestack/kabuki/routing';
import { routes } from '../routes.js';
import { Home, HomeView } from './actor-home/index.js';

export const HomePage = Actor.define('HomePage', {
  requires: [Navigation],
  message: Schema.TaggedUnion({ Opened: { path: Schema.String } }),
}).build({
  children: {
    home: Actor.child(Home, {
      emits: { Opened: ({ path }) => ({ _tag: 'Opened', path }) },
    }),
  },
  on: {
    Opened: ({ path }) => ({
      command: Router.push(routes.Worktree({ path })),
    }),
  },
});

export const HomePageView = View.make(HomePage, ({ children }) => (
  <HomeView instance={children.home} />
));
