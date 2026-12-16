import { Effect, Option, Stream } from 'effect';
import {
  type Computer,
  ComputersRpc,
  HostRefused,
  type Storage,
} from '@kestack/connect-host-contract';
import type { Cloud, Computer as Listed } from '../../cloud/contract/index.ts';
import type { FrameAt } from '../contract/index.ts';
import type { Hosting } from './host.ts';

const runs = (plugin: string) => (computer: Listed) =>
  computer.plugins.some((each) => each.plugin === plugin && each.on);

export const runningOf = (cloud: Cloud['Service'], at: FrameAt) =>
  cloud.listing(at.account).pipe(
    Stream.filter((listing) => listing._tag === 'Listed'),
    Stream.map(({ computers }) => computers.filter(runs(at.plugin))),
  );

export const storageOf = (local: boolean): Storage =>
  local ? 'persistent' : 'ephemeral';

const shownOf = (plugin: string, computer: Listed): Computer => {
  const here = computer.plugins.find((each) => each.plugin === plugin);
  return {
    id: computer.id,
    name: computer.name,
    online: computer.online,
    kind: computer.kind,
    version: here?.version ?? null,
    status: here?.status ?? null,
    updateRequired:
      computer.behind !== undefined &&
      (computer.behind.required ||
        computer.behind.requiredPlugins.includes(plugin)),
  };
};

const NOT_YOURS = 'That Computer doesn’t run this app for you.';

export const yours = ({ cloud, at }: Hosting, computer: string) =>
  Stream.runHead(cloud.listing(at.account)).pipe(
    Effect.flatMap((listing) => {
      if (Option.isNone(listing) || listing.value._tag !== 'Listed')
        return Effect.fail(
          new HostRefused({ why: 'Cloud isn’t answering right now.' }),
        );
      const found = listing.value.computers.find(({ id }) => id === computer);
      return found !== undefined && runs(at.plugin)(found)
        ? Effect.succeed(found)
        : Effect.fail(new HostRefused({ why: NOT_YOURS }));
    }),
  );

export const computersHandlers = ({ cloud, at, local }: Hosting) =>
  ComputersRpc.toLayer({
    Computers: () =>
      runningOf(cloud, at).pipe(
        Stream.map((computers) => ({
          account: at.account,
          storage: storageOf(local),
          computers: computers.map((computer) => shownOf(at.plugin, computer)),
        })),
        Stream.changesWith(
          (one, other) => JSON.stringify(one) === JSON.stringify(other),
        ),
      ),
  });
