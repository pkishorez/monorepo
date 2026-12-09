import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-device/stories/index.ts';
import { accounts } from './services/accounts/fake/index.ts';
import { computers } from './services/computers/fake/index.ts';
import { databases } from './services/databases/fake/index.ts';
import { network } from './services/network/fake/index.ts';
import { pages } from './services/pages/fake/index.ts';
import { tabs } from './services/tabs/fake/index.ts';
import { versions } from './services/versions/fake/index.ts';

export const world = FakeWorld.make(
  [databases, accounts, network, computers, pages, tabs, versions],
  {
    stories,
  },
);
