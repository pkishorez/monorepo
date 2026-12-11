import type { StatusTone } from '@kestack/connect-protocol/heartbeat';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  attemptOf,
  type Change,
  type Computer,
  type Door,
  failureOf,
  pendingOf,
  shownOf,
  titleOf,
  type Write,
} from '../../../../logic/shared/index.ts';
import type { ComputersShape, Grouping } from './shape.ts';

type Self = Pick<InstanceOf<typeof ComputersShape>, 'model' | 'props'>;

type Kept =
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success' | 'Failure';
      readonly value: ReadonlyArray<{ readonly by: Grouping }> | null;
    };

interface Held {
  readonly data?:
    | {
        readonly grouping?: { readonly value: Kept | null };
        readonly doors?: { readonly value: ReadonlyArray<Door> };
      }
    | undefined;
}

export interface Failed {
  readonly id: string;
  readonly change: Change;
  readonly attempt: string;
  readonly reason: string;
}

export interface PluginRow {
  readonly plugin: string;
  readonly title: string;
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly line: string;
  readonly why: string | null;
  readonly running: boolean;
  readonly busy: boolean;
  readonly update: string | null;
  readonly failure: Failed | null;
}

export interface ComputerRow {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly kind: string | null;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly removing: boolean;
  readonly renaming: boolean;
  readonly failure: Failed | null;
  readonly plugins: ReadonlyArray<PluginRow>;
  readonly noApps: boolean;
}

const KIND = { mac: 'Mac', linux: 'Linux', windows: 'Windows' } as const;

const failedOf = (write: Write | null): Failed | null =>
  write === null || write.failed === null
    ? null
    : {
        id: write.id,
        change: write.change,
        attempt: attemptOf(write.change),
        reason: write.failed,
      };

const PENDING_LINE: Partial<Record<Change['_tag'], string>> = {
  Stop: 'Stopping…',
  Start: 'Starting…',
  Reload: 'Reloading…',
};

const pluginRowsOf = (
  computer: Computer,
  computers: ReadonlyArray<Computer>,
  writes: ReadonlyArray<Write>,
): ReadonlyArray<PluginRow> =>
  computer.plugins
    .filter(({ on }) => on)
    .map((plugin) => {
      const id = `${computer.id}/${plugin.plugin}`;
      const pending = pendingOf(writes, id);
      const shown = shownOf(plugin, computer.online);
      const line = pending === null ? undefined : PENDING_LINE[pending._tag];
      return {
        plugin: plugin.plugin,
        title: titleOf(computers, plugin.plugin),
        tone: line === undefined ? shown.tone : 'busy',
        stale: line === undefined && shown.stale,
        line: `${line ?? shown.line}${plugin.runner === 'docker' ? ' · Docker' : ''}`,
        why: pending === null || pending._tag === 'Reload' ? shown.why : null,
        running:
          pending?._tag === 'Start'
            ? true
            : pending?._tag === 'Stop'
              ? false
              : plugin.running,
        busy: pending !== null,
        update: plugin.update,
        failure: failedOf(failureOf(writes, id)),
      };
    });

export const computerRowsOf = ({
  model,
  props,
}: Self): ReadonlyArray<ComputerRow> =>
  props.computers.map((computer) => {
    const rename = pendingOf(model.writes, `${computer.id}#rename`);
    return {
      id: computer.id,
      name:
        rename?._tag === 'Rename'
          ? (rename.displayName ?? computer.reported)
          : computer.name,
      reported: computer.reported,
      kind: computer.kind === null ? null : KIND[computer.kind],
      online: computer.online,
      lastSeen: computer.lastSeen,
      outdated: computer.outdated,
      removing: pendingOf(model.writes, `${computer.id}#remove`) !== null,
      renaming: rename !== null,
      failure: failedOf(
        failureOf(model.writes, `${computer.id}#rename`) ??
          failureOf(model.writes, `${computer.id}#remove`),
      ),
      plugins: pluginRowsOf(computer, props.computers, model.writes),
      noApps: computer.plugins.length === 0,
    };
  });

export const groupingOf = ({
  model,
  data,
}: {
  readonly model: { readonly grouping: Grouping | null };
} & Held): Grouping | null => {
  if (model.grouping !== null) return model.grouping;
  const kept = data?.grouping?.value ?? { _tag: 'Pending' };
  return kept._tag === 'Pending' ? null : (kept.value?.[0]?.by ?? 'app');
};

export interface AppPlace extends Pick<
  PluginRow,
  'tone' | 'stale' | 'line' | 'why' | 'busy' | 'failure'
> {
  readonly id: string;
  readonly name: string;
}

export interface AppGroup {
  readonly plugin: string;
  readonly title: string;
  readonly url: string | null;
  readonly places: ReadonlyArray<AppPlace>;
}

export const appGroupsOf = (self: Self & Held): ReadonlyArray<AppGroup> => {
  const rows = computerRowsOf(self);
  const doors = self.data?.doors?.value ?? [];
  return self.props.plugins.map(({ name }) => ({
    plugin: name,
    title: titleOf(self.props.computers, name),
    url: doors.find(({ plugin }) => plugin === name)?.url ?? null,
    places: rows.flatMap((computer) =>
      computer.plugins
        .filter(({ plugin }) => plugin === name)
        .map(({ tone, stale, line, why, busy, failure }) => ({
          id: computer.id,
          name: computer.name,
          tone,
          stale,
          line,
          why,
          busy,
          failure,
        })),
    ),
  }));
};
