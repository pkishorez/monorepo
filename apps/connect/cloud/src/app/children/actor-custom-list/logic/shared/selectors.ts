import type { InstanceOf } from '@kestack/kabuki/types';
import type { CustomPlugin } from '@kestack/connect/computer';
import { reachable } from '../../../../logic/shared/index.ts';
import type { CustomListShape } from './shape.ts';

type Data = InstanceOf<typeof CustomListShape>;

export interface Target {
  readonly id: string;
  readonly url: string;
  readonly key: string;
}

export const targetsOf = ({ data }: Data): ReadonlyArray<Target> => {
  const saved = data.saved.value;
  return (saved.computers ?? []).flatMap((computer) =>
    computer.url !== null && reachable(saved, computer)
      ? [{ id: computer.id, url: computer.url, key: computer.key }]
      : [],
  );
};

export const targetKey = (target: Target) =>
  `${target.id} ${target.url} ${target.key}`;

export const targetOfKey = (data: Data, key: string) =>
  targetsOf(data).find((target) => targetKey(target) === key) ?? null;

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

const toneOf = (custom: CustomPlugin, online: boolean): Tone => {
  if (!online) return 'idle';
  switch (custom.status?._tag) {
    case 'Ready':
      return 'ready';
    case 'Failed':
      return 'failed';
    case undefined:
    case 'Stopped':
      return 'idle';
    default:
      return 'busy';
  }
};

export interface CustomRow {
  readonly computer: string;
  readonly computerName: string;
  readonly plugin: string;
  readonly title: string;
  readonly label: string;
  readonly about: string;
  readonly tone: Tone;
  readonly why: string | null;
  readonly current: boolean;
}

export type CustomPanel =
  | { readonly _tag: 'Loading' }
  | { readonly _tag: 'NoComputer' }
  | { readonly _tag: 'NoneYet' }
  | { readonly _tag: 'Listed'; readonly rows: ReadonlyArray<CustomRow> };

const labelled = (rows: ReadonlyArray<CustomRow>) =>
  rows.map((row) =>
    rows.some((other) => other !== row && other.title === row.title)
      ? { ...row, label: `${row.title} · ${row.computerName}` }
      : row,
  );

export const panelOf = ({ data, model, props }: Data): CustomPanel => {
  const saved = data.saved.value;
  if (saved.computers === null) return { _tag: 'Loading' };
  if (saved.computers.length === 0) return { _tag: 'NoComputer' };
  const rows = saved.computers.flatMap((computer) => {
    const online = reachable(saved, computer);
    return (model.listed[computer.id] ?? []).map((custom): CustomRow => ({
      computer: computer.id,
      computerName: computer.name,
      plugin: custom.plugin,
      title: custom.title,
      label: custom.title,
      about: custom.about,
      tone: toneOf(custom, online),
      why: custom.status?._tag === 'Failed' ? custom.status.why : null,
      current:
        props.open?.computer === computer.id &&
        props.open.plugin === custom.plugin,
    }));
  });
  if (rows.length > 0) return { _tag: 'Listed', rows: labelled(rows) };
  const heard = saved.computers.some((computer) =>
    Object.hasOwn(model.listed, computer.id),
  );
  return heard || targetsOfSaved(saved).length === 0
    ? { _tag: 'NoneYet' }
    : { _tag: 'Loading' };
};

const targetsOfSaved = (saved: Data['data']['saved']['value']) =>
  (saved.computers ?? []).filter(
    (computer) => computer.url !== null && reachable(saved, computer),
  );

export const byComputer = (
  rows: ReadonlyArray<CustomRow>,
): ReadonlyArray<readonly [string, ReadonlyArray<CustomRow>]> => {
  const groups = new Map<string, Array<CustomRow>>();
  for (const row of rows)
    groups.set(row.computerName, [
      ...(groups.get(row.computerName) ?? []),
      row,
    ]);
  return Array.from(groups);
};
