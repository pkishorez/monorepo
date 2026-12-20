import { FakeWorld } from '@kestack/kabuki/fake';
import { scenes } from './actor-app/scenes/index.ts';
import { cloud } from './services/cloud/fake/index.ts';
import { connectServer } from './services/connect-server/fake/index.ts';

export const world = FakeWorld.make([cloud, connectServer], { scenes });
