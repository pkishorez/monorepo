import { appsSeen, computersSeen, linkTo } from '../../../shared/index.ts';
import type { Connections, Known } from '../../../shared/index.ts';

interface Seen extends Known {
  readonly props: { readonly connections: Connections };
}

const linked = (seen: Seen) =>
  computersSeen(seen).map((computer) => ({
    computer,
    link: linkTo(seen.props.connections, computer),
  }));

export const missing = (seen: Seen) => {
  const ids = linked(seen).flatMap(({ computer, link }) =>
    link === 'Online' || link === 'Stopped' ? [] : [computer.computerId],
  );
  return ids.length === 0 ? [] : [ids.join(' ')];
};

const lines = (
  apps: ReadonlyArray<{
    readonly id: string;
    readonly server: string | undefined;
    readonly isStopped: boolean;
  }>,
) =>
  apps
    .map(({ id, server, isStopped }) =>
      [id, server, ...(isStopped ? ['stopped'] : [])].join(' '),
    )
    .sort()
    .join(', ');

export const differences = (seen: Seen) =>
  linked(seen).flatMap(({ computer, link }) => {
    const { computerId } = computer;
    const there = seen.props.connections.computers[computerId]?.seen ?? null;
    if (link !== 'Online' || there === null) return [];
    const now = appsSeen(seen)?.now ?? [];
    const inCloud = lines(
      computer.apps.map(({ id, state }) => ({
        id,
        server: now.find((app) => app.id === id)?.server,
        isStopped: state === 'Stopped',
      })),
    );
    const onComputer = lines(
      there.apps.map(({ id, server, status }) => ({
        id,
        server,
        isStopped: status._tag === 'Stopped',
      })),
    );
    return inCloud === onComputer
      ? []
      : [`${computerId}: ${inCloud} → ${onComputer}`];
  });
