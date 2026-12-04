import { FakeWorld } from '@kestack/kabuki/fake';
import { accounts } from './services/accounts/fake/index.ts';
import { network } from './services/network/fake/index.ts';

export const world = FakeWorld.make([accounts, network]);
