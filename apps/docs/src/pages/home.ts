import { Page } from '@kestack/kabuki/routing';
import { about } from './shared/content/index.ts';

export const Home = Page.define({
  path: '/',
  metadata: about('/', 'Home', 'Everything I build, in one monorepo.'),
});

export const HomeLive = Home.build();
