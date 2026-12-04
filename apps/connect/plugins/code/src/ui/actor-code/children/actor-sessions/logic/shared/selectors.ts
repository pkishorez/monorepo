import type { InstanceOf } from '@kestack/kabuki/types';
import type { SessionState } from '@kestack/connect-plugin-code/api';
import type { GroupBy, Tone } from '../../../../logic/shared/index.ts';
import type { SessionsShape, SettledList, SettledRow } from './shape.ts';

type Data = InstanceOf<typeof SessionsShape>;

type Result<R> = {
  readonly _tag: string;
  readonly value?: ReadonlyArray<R> | null;
};

const rowsIn = <R>(result: Result<R>): ReadonlyArray<R> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

export interface Row {
  readonly key: string;
  readonly id: string;
  readonly title: string;
  readonly place: string;
  readonly project: string;
  readonly projectId: string;
  readonly tone: Tone;
  readonly needsYou: boolean;
  readonly at: number;
  readonly current: boolean;
  readonly writable: boolean;
}

export interface Group {
  readonly id: string;
  readonly title: string | null;
  readonly rows: ReadonlyArray<Row>;
}

export const toneOfState = (state: SessionState): Tone => {
  switch (state) {
    case 'running':
      return 'busy';
    case 'failed':
    case 'interrupted':
      return 'failed';
    default:
      return 'idle';
  }
};

const titleOf = (title: string) =>
  title.trim() === '' ? 'New session' : title;

export const groupByOf = ({ data }: Data): GroupBy =>
  rowsIn(data.prefs.value)[0]?.groupBy ?? 'none';

const LISTING: SettledList = { _tag: 'Listing' };

const projectNamesOf = ({ data }: Data) =>
  new Map(
    rowsIn(data.projects.value).map((project) => [
      `${project.key}/${project.id}`,
      project.name,
    ]),
  );

const isCurrent = (data: Data, key: string, id: string) =>
  data.props.current?.key === key && data.props.current.session === id;

interface Listed {
  readonly key: string;
  readonly id: string;
  readonly title: string;
  readonly project: string;
  readonly state: SessionState;
  readonly needsYou: boolean;
}

const rowOf = (
  data: Data,
  names: ReadonlyMap<string, string>,
  listed: Listed,
  at: number,
): Row => ({
  key: listed.key,
  id: listed.id,
  title: titleOf(listed.title),
  place: data.props.places[listed.key] ?? listed.key,
  project: names.get(`${listed.key}/${listed.project}`) ?? 'Project',
  projectId: listed.project,
  tone: toneOfState(listed.state),
  needsYou: listed.needsYou,
  at,
  current: isCurrent(data, listed.key, listed.id),
  writable: data.props.writable.includes(listed.key),
});

const newestFirst = (rows: ReadonlyArray<Row>) =>
  rows.toSorted((a, b) => b.at - a.at);

const activeRowsOf = (data: Data): ReadonlyArray<Row> => {
  const names = projectNamesOf(data);
  return newestFirst(
    rowsIn(data.data.sessions.value)
      .filter((session) => session.settledAt === null)
      .map((session) => rowOf(data, names, session, session.activeAt)),
  );
};

const settledOf = (data: Data) =>
  data.props.keys.flatMap((key) => {
    const list = data.model.settled[key];
    return list?._tag === 'Listed'
      ? list.rows.map((row: SettledRow) => ({ ...row, key }))
      : [];
  });

export const isListing = (data: Data) =>
  data.model.tab === 'active'
    ? data.data.sessions.value._tag === 'Pending'
    : data.props.keys.some(
        (key) => (data.model.settled[key] ?? LISTING)._tag === 'Listing',
      ) && settledOf(data).length === 0;

const settledRowsOf = (data: Data): ReadonlyArray<Row> => {
  const names = projectNamesOf(data);
  return newestFirst(
    settledOf(data).map((row) => rowOf(data, names, row, row.settledAt)),
  );
};

export const rowsOf = (data: Data) =>
  data.model.tab === 'active' ? activeRowsOf(data) : settledRowsOf(data);

export const unlistedOf = (data: Data) =>
  data.model.tab === 'settled'
    ? data.props.keys.flatMap((key) => {
        const list = data.model.settled[key];
        return list?._tag === 'Unlisted'
          ? [`${data.props.places[key] ?? key}: ${list.why}`]
          : [];
      })
    : [];

const groupIdOf = (row: Row, groupBy: GroupBy) => {
  switch (groupBy) {
    case 'none':
      return '';
    case 'computer':
      return row.key;
    case 'project':
      return `${row.key}/${row.projectId}`;
  }
};

const groupTitleOf = (row: Row, groupBy: GroupBy) => {
  switch (groupBy) {
    case 'none':
      return null;
    case 'computer':
      return row.place;
    case 'project':
      return `${row.project} · ${row.place}`;
  }
};

export const groupsOf = (
  rows: ReadonlyArray<Row>,
  groupBy: GroupBy,
): ReadonlyArray<Group> => {
  const groups = new Map<string, { title: string | null; rows: Row[] }>();
  for (const row of rows) {
    const id = groupIdOf(row, groupBy);
    const group = groups.get(id) ?? {
      title: groupTitleOf(row, groupBy),
      rows: [],
    };
    group.rows.push(row);
    groups.set(id, group);
  }
  return [...groups].map(([id, group]) => ({ id, ...group }));
};

export const metaOf = (row: Row, groupBy: GroupBy) => {
  switch (groupBy) {
    case 'none':
      return `${row.place} · ${row.project}`;
    case 'computer':
      return row.project;
    case 'project':
      return null;
  }
};

export const listingSettledOf = (data: Data) =>
  data.model.tab === 'settled'
    ? data.props.keys.filter(
        (key) => (data.model.settled[key] ?? LISTING)._tag === 'Listing',
      )
    : [];

export const undoingOf = ({ model }: Data) =>
  model.undo === null ? [] : [model.undo.session];

export const settleTitleOf = (data: Data, key: string, id: string) =>
  activeRowsOf(data).find((row) => row.key === key && row.id === id)?.title ??
  'Session';
