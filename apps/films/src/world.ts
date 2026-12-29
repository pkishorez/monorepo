import { FakeWorld } from '@kestack/kabuki/fake';
import { scenes } from './actor-app/scenes/index.ts';
import { projector } from './services/projector/fake/index.ts';

export const world = FakeWorld.make([projector], { scenes });
