import { MiniDevtools } from '@kestack/devtools-kabuki/mini';
import { Plugin } from '@kestack/connect-plugin/ui';
import { world } from '../fake.ts';
import { ExplainerPlugin } from '../plugin.ts';
import {
  cards,
  ExplainerReplica,
  ExplainerView,
} from './actor-explainer/index.ts';

export default Plugin.ui(ExplainerPlugin, ExplainerView, {
  shows: 'one',
  replicas: [ExplainerReplica],
  cards,
  fake: { world, Stories: MiniDevtools },
});
