import { Schema } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { SessionState } from '@kestack/connect-plugin-code/api';
import {
  CodeDevice,
  CodeReplica,
  GroupBy,
  Keys,
  ListedProjects,
  SessionAt,
} from '../../../../logic/shared/index.ts';
import { Tails } from '../../../../capabilities/tails/contract/index.ts';

type Collections = ReturnType<typeof CodeReplica.at>;

const sessionsOf = (q: InitialQueryBuilder, key: string, at: number) => {
  const alias = `session${at}` as 'session';
  return q
    .from({ [alias]: CodeReplica.at(key).sessions } as {
      session: Collections['sessions'];
    })
    .select((row) => ({ ...row[alias], key }));
};

export const ListedSessions = Replica.read('ListedSessions', {
  uses: [CodeReplica],
  args: Keys,
  query:
    ({ keys }) =>
    (q) => {
      const [first, ...others] = keys;
      if (first === undefined)
        throw new Error(
          'ListedSessions reads the Sessions of one Instance or more',
        );
      return q.unionAll(
        sessionsOf(q, first, 0),
        ...others.map((key, at) => sessionsOf(q, key, at + 1)),
      );
    },
});

export const DevicePrefs = Replica.read('CodePrefs', {
  uses: [CodeDevice],
  args: Schema.Struct({}),
  query: () => (q) => q.from({ prefs: CodeDevice.at().prefs }),
});

export const Tab = Schema.Literals(['active', 'settled']);
export type Tab = typeof Tab.Type;

export const SettledRow = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  title: Schema.String,
  state: SessionState,
  needsYou: Schema.Boolean,
  settledAt: Schema.Finite,
});
export type SettledRow = typeof SettledRow.Type;

export const SettledList = Schema.Union([
  Schema.TaggedStruct('Listing', {}),
  Schema.TaggedStruct('Listed', { rows: Schema.Array(SettledRow) }),
  Schema.TaggedStruct('Unlisted', { why: Schema.String }),
]);
export type SettledList = typeof SettledList.Type;

export const Undo = Schema.Struct({
  ...SessionAt.fields,
  title: Schema.String,
});

const Ended = { args: SessionAt, failed: Schema.NullOr(Schema.String) };

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const SessionsShape = Actor.define('Sessions', {
  description:
    'The session list: the active Sessions of every code Instance, joined, newest activity first, each row its title, Computer and Project with a status dot and a "needs you" mark; grouped by nothing, Computer or Project as this browser keeps it; a Settled tab read from each Computer when shown; a Session settled from its row, with Undo. Each row that comes into view fetches its Session’s last page ahead.',
  requires: [CodeReplica, CodeDevice, ConnectUiHost, Tails, Navigation],
  props: Schema.Struct({
    keys: Schema.Array(Schema.String),
    places: Schema.Record(Schema.String, Schema.String),
    writable: Schema.Array(Schema.String),
    current: Schema.NullOr(SessionAt),
    atRoot: Schema.Boolean,
  }),
  model: {
    tab: Tab,
    settled: Schema.Record(Schema.String, SettledList),
    undo: Schema.NullOr(Undo),
    problem: Schema.NullOr(Schema.String),
  },
  data: {
    sessions: ListedSessions.result,
    projects: ListedProjects.result,
    prefs: DevicePrefs.result,
  },
  message: {
    TabPicked: asked(
      { tab: Tab },
      'Show the active Sessions, or the Settled ones, read anew from each Computer',
    ),
    GroupPicked: asked(
      { groupBy: GroupBy },
      'Group the list by nothing, by Computer or by Project; this browser keeps the choice',
    ),
    SettleAsked: asked(
      SessionAt.fields,
      'Settle this Session: put it away, kept whole, with Undo for a few seconds',
    ),
    UnsettleAsked: asked(
      SessionAt.fields,
      'Bring a Settled Session back to the active list',
    ),
    UndoAsked: asked({}, 'Bring back the Session just settled'),
    ProblemDismissed: asked({}, 'Hide what went wrong with the last change'),
    RowsSeen: { rows: Schema.Array(SessionAt) },
    UndoExpired: { session: Schema.String },
    SettledListed: { key: Schema.String, rows: Schema.Array(SettledRow) },
    SettledUnlisted: { key: Schema.String, why: Schema.String },
    Settled: Ended,
    Unsettled: Ended,
    Grouped: { failed: Schema.NullOr(Schema.String) },
    FirstFound: SessionAt,
  },
});
