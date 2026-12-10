import type { StatusTone } from '@kestack/connect-protocol/heartbeat';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  attemptOf,
  type Change,
  type Computer,
  failureOf,
  pendingOf,
  shownOf,
  titleOf,
  type Write,
} from '../../../../logic/shared/index.ts';
import type { ComputersShape } from './shape.ts';

type Self = Pick<InstanceOf<typeof ComputersShape>, 'model' | 'props'>;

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
