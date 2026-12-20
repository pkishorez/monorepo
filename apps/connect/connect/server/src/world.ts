import { FakeWorld } from '@kestack/kabuki/fake';
import { scenes } from './actor-server/scenes/index.ts';
import { cloud } from './services/cloud/fake/index.ts';
import { launcher } from './services/launcher/fake/index.ts';
import { tunnel } from './services/tunnel/fake/index.ts';

export const world = FakeWorld.make([cloud, launcher, tunnel], { scenes });

export const input = {
  computerId: 'ada-macbook',
  name: 'Ada-MacBook',
  version: '1.4.0',
  pace: { again: 50, longest: 1_000 },
};
