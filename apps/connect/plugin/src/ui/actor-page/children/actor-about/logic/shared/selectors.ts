import type { InstanceOf } from '@kestack/kabuki/types';
import { accountBytes, type Usage } from '../../../../../shared/index.js';
import type { AboutShape, Kept } from './shape.js';

type Data = InstanceOf<typeof AboutShape>;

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

export const keptOf = (usage: Usage, account: string): Kept => {
  const mine = usage.accounts.find((each) => each.account === account);
  const others = usage.accounts.filter((each) => each.account !== account);
  const othersBytes = others.reduce((sum, each) => sum + accountBytes(each), 0);
  return {
    _tag: 'Measured',
    total:
      usage.deviceBytes +
      othersBytes +
      (mine === undefined ? 0 : accountBytes(mine)),
    computers: (mine?.computers ?? []).map((each) => ({
      id: each.computer,
      bytes: each.rowBytes + each.fileBytes,
    })),
    others: { count: others.length, bytes: othersBytes },
  };
};

export interface Fact {
  readonly title: string;
  readonly caption: string | null;
  readonly busy: boolean;
}

const fact = (title: string, caption: string | null, busy = false): Fact => ({
  title,
  caption,
  busy,
});

export const versionOf = ({ props, data }: Data): Fact => {
  const loaded = data.loaded.value?.version ?? null;
  const update = data.loaded.value?.update ?? null;
  const { served } = props;
  if (update === 'offline')
    return loaded === null
      ? fact('Version unknown', 'Offline')
      : fact(`Version ${loaded}`, 'Offline');
  if (served === null)
    return loaded === null
      ? fact('Version unknown', null)
      : fact(`Version ${loaded}`, null);
  if (loaded === null || loaded === served)
    return fact(`Version ${served}`, 'Up to date');
  if (update === 'stuck')
    return fact(`Version ${loaded}`, `${served} opens next time`);
  return fact(`Updating to ${served}…`, 'The page reloads by itself', true);
};

export interface KeptRow {
  readonly id: string;
  readonly name: string;
  readonly size: string;
}

export const keptRowsOf = ({ props, data }: Data): ReadonlyArray<KeptRow> => {
  const kept = data.kept.value;
  if (kept === null || kept._tag === 'Unmeasured') return [];
  const names = new Map(props.names.map(({ id, name }) => [id, name]));
  const listed = kept.computers
    .filter(({ bytes }) => bytes > 0)
    .map(({ id, bytes }) => ({
      id,
      known: names.has(id),
      name: names.get(id) ?? 'A Computer no longer listed',
      size: bytesText(bytes),
    }))
    .sort(
      (one, other) =>
        Number(other.known) - Number(one.known) ||
        one.name.localeCompare(other.name),
    );
  const { count, bytes } = kept.others;
  return [
    ...listed,
    ...(count === 0
      ? []
      : [
          {
            id: 'others',
            name: count === 1 ? 'Another account' : `${count} other accounts`,
            size: bytesText(bytes),
          },
        ]),
  ];
};

export const totalOf = ({ data }: Data): string | null => {
  const kept = data.kept.value;
  if (kept === null) return null;
  return kept._tag === 'Unmeasured' ? 'Unknown' : bytesText(kept.total);
};

type Installed = Data['data']['installed']['value'];

export const idle = (installed: Installed): boolean =>
  installed !== null && installed.busy === null;

export interface InstalledFact extends Fact {
  readonly action: 'check' | 'update' | null;
}

const dayOf = (at: number) =>
  new Date(at).toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const captionOf = (installed: NonNullable<Installed>): string => {
  if (installed.busy === 'checking') return 'Checking for updates…';
  if (installed.busy === 'updating')
    return installed.newer === null
      ? 'Updating…'
      : `Updating to ${installed.newer}…`;
  if (installed.failed !== null) return installed.failed;
  if (installed.newer !== null) return `Version ${installed.newer} is ready`;
  return `Installed ${dayOf(installed.installedAt)}`;
};

export const installedOf = ({ data }: Data): InstalledFact | null => {
  const installed = data.installed.value;
  if (installed === null) return null;
  return {
    title: `Version ${installed.version}`,
    caption: captionOf(installed),
    busy: installed.busy !== null,
    action:
      installed.busy !== null
        ? null
        : installed.newer === null
          ? 'check'
          : 'update',
  };
};
