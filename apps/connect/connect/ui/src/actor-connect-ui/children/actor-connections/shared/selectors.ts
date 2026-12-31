import { appsSeen, computersSeen, linkTo } from '../../../shared/index.ts';
import type { Connection, Connections, Known } from '../../../shared/index.ts';

interface Seen extends Known {
  readonly props: { readonly connections: Connections };
}

const linked = (seen: Seen) =>
  computersSeen(seen).map((computer) => ({
    computer,
    link: linkTo(seen.props.connections, computer),
  }));

export const starting = (seen: Seen) =>
  linked(seen).some(({ link }) => link === 'Starting') ? ['cloud'] : [];

export const missing = (seen: Seen) => {
  const ids = linked(seen).flatMap(({ computer, link }) =>
    link === 'Online' || link === 'Stopped' ? [] : [computer.computerId],
  );
  return ids.length === 0 ? [] : [ids.join(' ')];
};

const LOCAL = 'local';

const lines = (
  apps: ReadonlyArray<{
    readonly id: string;
    readonly serverSha256: string | undefined;
    readonly isStopped: boolean;
  }>,
) =>
  apps
    .map(({ id, serverSha256, isStopped }) =>
      [id, serverSha256, ...(isStopped ? ['stopped'] : [])].join(' '),
    )
    .sort()
    .join(', ');

const said = ({ apps }: NonNullable<Connection['seen']>) =>
  lines(
    apps.map(({ id, serverSha256, status, local }) => ({
      id,
      serverSha256: local === null ? (serverSha256 ?? undefined) : LOCAL,
      isStopped: status._tag === 'Stopped',
    })),
  );

export const heardFrom = ({ props }: Pick<Seen, 'props'>) =>
  Object.entries(props.connections.computers).flatMap(
    ([computerId, { seen }]) =>
      seen === null ? [] : [`${computerId}: ${said(seen)}`],
  );

export const differences = (seen: Seen) =>
  linked(seen).flatMap(({ computer, link }) => {
    const { computerId } = computer;
    const there = seen.props.connections.computers[computerId]?.seen ?? null;
    if (link !== 'Online' || there === null) return [];
    const now = appsSeen(seen)?.now ?? [];
    const inCloud = lines(
      computer.apps.map(({ id, state, local }) => ({
        id,
        serverSha256:
          local === null
            ? now.find((app) => app.id === id)?.serverSha256
            : LOCAL,
        isStopped: state === 'Stopped',
      })),
    );
    const onComputer = said(there);
    return inCloud === onComputer
      ? []
      : [`${computerId}: ${inCloud} → ${onComputer}`];
  });
