import type { UiUpdate } from '@kestack/connect-protocol/forward';
import type { Computer, Session } from '../../transport.js';
import { whyOf } from '../../working.js';
import {
  accountBytes,
  type AccountUsage,
  type Usage,
} from '../../store/tree/usage.js';

const UNITS = ['bytes', 'KB', 'MB', 'GB', 'TB'] as const;

export const bytesText = (bytes: number): string => {
  if (bytes < 1024) return bytes === 0 ? 'Nothing' : `${bytes} bytes`;
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < UNITS.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = size < 10 ? 1 : 0;
  return `${size.toLocaleString('en', { maximumFractionDigits: digits })} ${UNITS[unit]}`;
};

export type PageVersion =
  | { readonly _tag: 'Unknown' }
  | { readonly _tag: 'Current'; readonly version: string }
  | { readonly _tag: 'Updating'; readonly to: string }
  | {
      readonly _tag: 'Waiting';
      readonly running: string;
      readonly newer: string;
    }
  | { readonly _tag: 'Offline'; readonly running: string | null };

export const pageVersionOf = (options: {
  readonly loaded: string | null;
  readonly update: UiUpdate | null;
  readonly served: string | null;
}): PageVersion => {
  const { loaded, update, served } = options;
  if (update === 'offline') return { _tag: 'Offline', running: loaded };
  if (served === null)
    return loaded === null
      ? { _tag: 'Unknown' }
      : { _tag: 'Current', version: loaded };
  if (loaded === null || loaded === served)
    return { _tag: 'Current', version: served };
  if (update === 'stuck')
    return { _tag: 'Waiting', running: loaded, newer: served };
  return { _tag: 'Updating', to: served };
};

export interface ShownComputer {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
  readonly broken: boolean;
  readonly version: string | null;
}

export const computersOf = (session: Session | null) =>
  (session?.computers ?? []).map((computer: Computer): ShownComputer => ({
    id: computer.id,
    name: computer.name,
    online: computer.online,
    broken: whyOf(computer) !== null,
    version: computer.version ?? null,
  }));

export interface KeptComputer {
  readonly id: string;
  readonly name: string;
  readonly listed: boolean;
  readonly rows: number;
  readonly fileBytes: number;
  readonly bytes: number;
}

export interface Kept {
  readonly total: number;
  readonly mine: {
    readonly bytes: number;
    readonly computers: ReadonlyArray<KeptComputer>;
  };
  readonly others: { readonly count: number; readonly bytes: number };
}

const keptComputersOf = (
  usage: AccountUsage | undefined,
  computers: ReadonlyArray<ShownComputer>,
): ReadonlyArray<KeptComputer> => {
  const names = new Map(computers.map(({ id, name }) => [id, name]));
  return (usage?.computers ?? [])
    .map((computer) => ({
      id: computer.computer,
      name: names.get(computer.computer) ?? computer.computer,
      listed: names.has(computer.computer),
      rows: computer.rows,
      fileBytes: computer.fileBytes,
      bytes: computer.rowBytes + computer.fileBytes,
    }))
    .sort(
      (one, other) =>
        Number(other.listed) - Number(one.listed) ||
        one.name.localeCompare(other.name),
    );
};

export const keptOf = (
  usage: Usage,
  account: string,
  computers: ReadonlyArray<ShownComputer>,
): Kept => {
  const mine = usage.accounts.find((each) => each.account === account);
  const others = usage.accounts.filter((each) => each.account !== account);
  const mineBytes = mine === undefined ? 0 : accountBytes(mine);
  const othersBytes = others.reduce((sum, each) => sum + accountBytes(each), 0);
  return {
    total: usage.deviceBytes + mineBytes + othersBytes,
    mine: {
      bytes: mineBytes,
      computers: keptComputersOf(mine, computers),
    },
    others: { count: others.length, bytes: othersBytes },
  };
};

export const keptLineOf = (computer: KeptComputer): string => {
  const rows =
    computer.rows === 1
      ? '1 row'
      : `${computer.rows.toLocaleString('en')} rows`;
  return computer.fileBytes > 0
    ? `${rows} · ${bytesText(computer.fileBytes)} of files`
    : rows;
};
