import { FakeWorld } from '@kestack/kabuki/fake';
import { stories } from './actor-device/stories/index.ts';
import { accounts } from './services/accounts/fake/index.ts';
import { network } from './services/network/fake/index.ts';

export const world = FakeWorld.make([accounts, network], { stories });
