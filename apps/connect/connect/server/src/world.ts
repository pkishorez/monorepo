import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-server/stories/index.ts';
import { cloud } from './services/cloud/fake/index.ts';
import { launcher } from './services/launcher/fake/index.ts';

export const world = FakeWorld.make([cloud, launcher], { stories });
