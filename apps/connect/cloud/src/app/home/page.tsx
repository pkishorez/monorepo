import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { HomePage } from '../logic/shared/index.ts';
import { Home, HomeView } from './actor-home/index.ts';

export const HomePageLive = HomePage.build({
  children: { home: Actor.child(Home) },
});

export const HomePageView = View.make(HomePageLive, ({ children }) => (
  <HomeView instance={children.home} />
));
