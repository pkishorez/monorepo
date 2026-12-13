import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './hub/actor-device/stories/index.ts';
import { accounts } from './hub/services/accounts/fake/index.ts';
import { agents } from './hub/services/agents/fake/index.ts';
import { cloud } from './hub/services/cloud/fake/index.ts';
import { databases } from './hub/services/databases/fake/index.ts';
import { frames } from './hub/services/frames/fake/index.ts';
import { network } from './hub/services/network/fake/index.ts';
import { pages } from './hub/services/pages/fake/index.ts';
import { phone } from './hub/services/phone/fake/index.ts';
import { storage } from './hub/services/storage/fake/index.ts';
import { versions } from './hub/services/versions/fake/index.ts';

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
