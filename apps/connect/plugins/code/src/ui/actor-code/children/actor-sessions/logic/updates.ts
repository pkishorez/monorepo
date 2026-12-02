import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { sessionRouteOf } from '../../../logic/shared/index.ts';
import { fetchAhead, saveGroupBy, settle, unsettle } from './commands.ts';
import { settleTitleOf, type SessionsShape } from './shared/index.ts';

export const init: InitOf<typeof SessionsShape> = () => ({
  model: { tab: 'active', settled: {}, undo: null, problem: null },
});

export const updates: UpdatesOf<typeof SessionsShape> = {
  FirstFound: (at) => ({ command: Router.replace(sessionRouteOf(at)) }),
  TabPicked: ({ tab }, { props }) => ({
    model: {
      tab,
      settled:
        tab === 'settled'
          ? Object.fromEntries(
              props.keys.map((key) => [key, { _tag: 'Listing' as const }]),
            )
          : {},
    },
  }),
  GroupPicked: ({ groupBy }) => ({
    command: saveGroupBy({ groupBy }),
  }),
  SettleAsked: ({ key, session }, data) => ({
    model: {
      undo: { key, session, title: settleTitleOf(data, key, session) },
      problem: null,
    },
    command: settle({ key, session }),
  }),
  UnsettleAsked: ({ key, session }, { model }) => {
    const list = model.settled[key];
    return {
      model: {
        problem: null,
        settled:
          list?._tag === 'Listed'
            ? {
                ...model.settled,
                [key]: {
                  ...list,
                  rows: list.rows.filter((row) => row.id !== session),
                },
              }
            : model.settled,
      },
      command: unsettle({ key, session }),
    };
  },
  UndoAsked: (_, { model }) =>
    model.undo === null
      ? {}
      : {
          model: { undo: null },
          command: unsettle({
            key: model.undo.key,
            session: model.undo.session,
          }),
        },
  UndoExpired: ({ session }, { model }) =>
    model.undo?.session === session ? { model: { undo: null } } : {},
  ProblemDismissed: () => ({ model: { problem: null } }),
  RowsSeen: ({ rows }) =>
    rows.length === 0 ? {} : { command: fetchAhead({ rows }) },
  SettledListed: ({ key, rows }, { model }) => ({
    model: { settled: { ...model.settled, [key]: { _tag: 'Listed', rows } } },
  }),
  SettledUnlisted: ({ key, why }, { model }) => ({
    model: { settled: { ...model.settled, [key]: { _tag: 'Unlisted', why } } },
  }),
  Settled: ({ args, failed }, { model }) =>
    failed === null
      ? {}
      : {
          model: {
            problem: failed,
            undo: model.undo?.session === args.session ? null : model.undo,
          },
        },
  Unsettled: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
  Grouped: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
};
