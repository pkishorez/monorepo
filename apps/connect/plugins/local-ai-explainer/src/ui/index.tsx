import { MiniDevtools } from '@kestack/devtools-kabuki/mini';
import { Plugin } from '@kestack/connect-plugin/ui';
import { world } from './fake.ts';
import { ExplainerPlugin } from '../plugin.ts';
import { cards, ExplainerView } from './actor-explainer/index.ts';
import { collections } from './replica/index.ts';

export default Plugin.ui(ExplainerPlugin, ExplainerView, {
  shows: 'one',
  collections,
  cards,
  fake: { world, Stories: MiniDevtools },
});
