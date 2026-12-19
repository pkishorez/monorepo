import { RpcGroup } from 'effect/rpc';
import { captureContract, diffContract } from '@kestack/rpc-toolkit/snapshot';
import { AboutCall } from '../about/index.ts';
import type { Contract, Contracts, LiveContracts } from './schema.ts';

type Calls = Contract['calls'];

const SHARED = captureContract(RpcGroup.make(AboutCall));

const aboutIn = ({ About }: Calls): Calls =>
  About === undefined ? {} : { About };

const isSameAbout = (a: Calls, b: Calls) =>
  diffContract(aboutIn(a), aboutIn(b)).length === 0;

export const refuseChangedAbout = (
  production: LiveContracts | null,
  here: Contracts,
): void => {
  const changed = Object.entries(here)
    .filter(([name, { calls }]) => {
      const live = production?.[name]?.calls ?? SHARED;
      return !isSameAbout(SHARED, calls) || !isSameAbout(live, calls);
    })
    .map(([name]) => name);
  if (changed.length > 0)
    throw new Error(
      `About changed in ${changed.join(', ')}. It must stay the same in every version, because it is how old and new parts find out that they do not fit`,
    );
};
