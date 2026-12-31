import { View } from '@kestack/kabuki/react';
import { goTo, hearMoves, listScenes, playMove } from './effects.ts';
import { PlayShape } from './shape.ts';
import { Body } from './view/index.ts';

const unmarked = {
  _tag: 'Marked',
  mark: { _tag: 'Nothing' },
} as const;

export const Play = PlayShape.build({
  init: () => ({
    model: {
      moves: [],
      scenes: [],
      results: {},
      last: null,
      refused: null,
      folds: {},
    },
    state: { _tag: 'Idle' },
  }),
  on: {
    HeardMoves: ({ moves }) => ({ model: { moves } }),
    Listed: ({ scenes }) => ({ model: { scenes } }),
    Folded: ({ id, isOpen }, { model }) => ({
      model: { folds: { ...model.folds, [id]: isOpen } },
    }),
    SpeedPicked: ({ speed }) => ({ emit: { _tag: 'SpeedPicked', speed } }),
    Widened: () => ({ emit: { _tag: 'Widened' } }),
  },
  workers: {
    moves: { run: hearMoves },
    scenes: { run: listScenes },
  },
  states: {
    Idle: {
      on: {
        MovePlayed: ({ id }, { model }) => {
          const move = model.moves.find((one) => one.id === id);
          return move === undefined
            ? {}
            : {
                state: {
                  _tag: 'Moving',
                  move,
                  shown: model.moves,
                  progress: null,
                },
                model: { refused: null, last: null },
                emit: [
                  { _tag: 'Acted' },
                  {
                    _tag: 'Marked',
                    mark: {
                      _tag: 'Playing',
                      at: 0,
                      total: move.steps.length,
                      done: 1 / move.steps.length,
                    },
                  },
                ],
              };
        },
        ScenePlayed: ({ id }, { model }) => ({
          state: {
            _tag: 'Going',
            id,
            next: [],
            shown: model.moves,
            isAll: false,
          },
          model: { refused: null, last: id },
          command: goTo({ id }),
          emit: { _tag: 'Acted' },
        }),
        AllPlayed: (_, { model }) => {
          const [first, ...next] = model.scenes.map(({ id }) => id);
          return first === undefined
            ? {}
            : {
                state: {
                  _tag: 'Going',
                  id: first,
                  next,
                  shown: model.moves,
                  isAll: true,
                },
                model: { refused: null, last: null, results: {} },
                command: goTo({ id: first }),
              };
        },
      },
    },
    Moving: {
      on: {
        MoveStepped: ({ progress }, { state }) => ({
          state: { ...state, progress },
          emit: {
            _tag: 'Marked',
            mark: {
              _tag: 'Playing',
              at: progress.at,
              total: progress.total,
              done: (progress.at + 1) / progress.total,
            },
          },
        }),
        MoveDone: () => ({ state: { _tag: 'Idle' }, emit: unmarked }),
        MoveFailed: ({ why }, { state }) => ({
          state: { _tag: 'Idle' },
          model: { refused: `${state.move.name} stopped. ${why}` },
          emit: [unmarked, { _tag: 'Failed' }],
        }),
        Stopped: () => ({ state: { _tag: 'Idle' }, emit: unmarked }),
      },
      workers: {
        move: { run: playMove },
      },
    },
    Going: {
      on: {
        Went: ({ id, why }, { model, state }) => {
          const [first, ...next] = state.next;
          return {
            model: { results: { ...model.results, [id]: why } },
            ...(first === undefined
              ? {
                  state: { _tag: 'Idle' as const },
                  ...(why !== null && !state.isAll
                    ? { emit: { _tag: 'Failed' as const } }
                    : {}),
                }
              : {
                  state: { ...state, id: first, next },
                  command: goTo({ id: first }),
                }),
          };
        },
        Stopped: (_, { state }) => ({ state: { ...state, next: [] } }),
      },
    },
  },
});

export const PlayView = View.make(Play, (self) => <Body {...self} />);
