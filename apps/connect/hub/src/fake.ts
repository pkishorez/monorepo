import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-device/stories/index.ts';
import { accounts } from './services/accounts/fake/index.ts';
import { agents } from './services/agents/fake/index.ts';
import { cloud } from './services/cloud/fake/index.ts';
import { databases } from './services/databases/fake/index.ts';
import { frames } from './services/frames/fake/index.ts';
import { network } from './services/network/fake/index.ts';
import { pages } from './services/pages/fake/index.ts';
import { phone } from './services/phone/fake/index.ts';
import { storage } from './services/storage/fake/index.ts';
import { versions } from './services/versions/fake/index.ts';

export const world = FakeWorld.make(
  [
    databases,
    accounts,
    network,
    cloud,
    pages,
    versions,
    storage,
    phone,
    frames,
    agents,
  ],
  { stories },
);
