import { computersSeen, linkTo, releasesSeen } from '../../../shared/index.ts';
import type { Connections, Known } from '../../../shared/index.ts';

interface Seen extends Known {
  readonly props: { readonly connections: Connections };
}

export const reachable = (known: Known) =>
  computersSeen(known).flatMap(({ computerId, status }) =>
    status._tag === 'Online'
      ? [{ computerId, address: status.address, key: status.key }]
      : [],
  );

const linked = (seen: Seen) =>
  computersSeen(seen).map((computer) => ({
    computer,
    link: linkTo(seen.props.connections, computer),
  }));

export const missing = (seen: Seen) => {
  const ids = linked(seen).flatMap(({ computer, link }) =>
    link === 'Connecting' || link === 'Unreached' ? [computer.computerId] : [],
  );
  return ids.length === 0 ? [] : [ids.join(' ')];
};

const lines = (
  apps: ReadonlyArray<{
    readonly id: string;
    readonly version: string | undefined;
    readonly isStopped: boolean;
  }>,
) =>
  apps
    .map(({ id, version, isStopped }) =>
      [id, version, ...(isStopped ? ['stopped'] : [])].join(' '),
    )
    .sort()
    .join(', ');

export const differences = (seen: Seen) =>
  linked(seen).flatMap(({ computer, link }) => {
    const { computerId } = computer;
    const there = seen.props.connections[computerId]?.seen ?? null;
    if (link !== 'Online' || there === null) return [];
    const versions = releasesSeen(seen)?.yours.apps ?? {};
    const inCloud = lines(
      computer.apps.map(({ id, state }) => ({
        id,
        version: versions[id],
        isStopped: state === 'Stopped',
      })),
    );
    const onComputer = lines(
      there.apps.map(({ id, version, status }) => ({
        id,
        version,
        isStopped: status._tag === 'Stopped',
      })),
    );
    return inCloud === onComputer
      ? []
      : [`${computerId}: ${inCloud} → ${onComputer}`];
  });
