import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-app/stories/index.js';
import { devtoolsServer } from './services/devtools-server/fake/index.js';

export const world = FakeWorld.make([devtoolsServer], { stories });
