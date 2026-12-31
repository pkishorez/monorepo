import { Flow } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import { check, playStory, setSpeed } from './effects.ts';
import { FlowsShape } from './shape.ts';
import { canGoOnWith, storyOf } from './shared/index.ts';
import { Body } from './view/index.ts';

const unmarked = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

const FRESH = { report: null, refused: null, open: null };

export const Flows = FlowsShape.build({
  init: () => ({
    model: { story: [], speed: 1, folds: {}, results: {}, ...FRESH },
    state: { _tag: 'Idle' },
  }),
  on: {
    StepTurned: ({ at }) => ({ model: { open: at } }),
    Folded: ({ id, isOpen }, { model }) => ({
      model: { folds: { ...model.folds, [id]: isOpen } },
    }),
    Widened: () => ({ emit: { _tag: 'Widened' } }),
  },
  states: {
    Idle: {
      on: {
        Added: ({ id }, self) =>
          canGoOnWith(self, id)
            ? { model: { story: [...self.model.story, id], ...FRESH } }
            : {},
        CutBack: ({ to }, { model }) => ({
          model: { story: model.story.slice(0, to), ...FRESH },
        }),
        FlowOpened: ({ id }, self) => ({
          model: {
            ...FRESH,
            story: storyOf(self, id),
            report: self.model.results[id] ?? null,
          },
        }),
        SpeedPicked: ({ speed }) => ({ model: { speed } }),
        Played: (_, { model }) =>
          model.story.length === 0
            ? {}
            : {
                state: { _tag: 'Playing', at: null, isPaused: false },
                model: FRESH,
                emit: [
                  { _tag: 'Acted' },
                  {
                    _tag: 'Marked',
                    mark: {
                      _tag: 'Playing',
                      at: 0,
                      total: model.story.length,
                    },
                  },
                ],
              },
        GroupPlayed: ({ id }, self) => {
          const [first, ...next] = Flow.under(self.props.listed, id);
          return first === undefined
            ? {}
            : {
                state: { _tag: 'Checking', id: first, next },
                model: { results: {}, refused: null },
                command: check({ id: first, story: storyOf(self, first) }),
              };
        },
      },
    },
    Playing: {
      on: {
        Reached: ({ at }, { model, state }) => ({
          state: { ...state, at },
          emit: {
            _tag: 'Marked',
            mark: {
              _tag: 'Playing',
              at: at.step,
              total: model.story.length,
            },
          },
        }),
        SpeedPicked: ({ speed }, { state }) =>
          speed === 'instant'
            ? {}
            : {
                model: { speed },
                ...(state.isPaused ? {} : { command: setSpeed({ speed }) }),
              },
        Paused: (_, { state }) => ({
          state: { ...state, isPaused: true },
          command: setSpeed({ speed: 0 }),
        }),
        Resumed: (_, { model, state }) => ({
          state: { ...state, isPaused: false },
          command: setSpeed({
            speed: model.speed === 'instant' ? 1 : model.speed,
          }),
        }),
        Stopped: () => ({ state: { _tag: 'Idle' }, emit: unmarked }),
        Ended: ({ report }) => ({
          state: { _tag: 'Idle' },
          model: { report, open: report.failure?.step ?? null },
          emit: report.ok ? unmarked : [unmarked, { _tag: 'Failed' }],
        }),
        Refused: ({ why }) => ({
          state: { _tag: 'Idle' },
          model: { refused: why },
          emit: [unmarked, { _tag: 'Failed' }],
        }),
      },
      workers: { story: { run: playStory } },
    },
    Checking: {
      on: {
        Checked: ({ id, report }, self) => {
          const [first, ...next] = self.state.next;
          return {
            model: { results: { ...self.model.results, [id]: report } },
            ...(first === undefined
              ? { state: { _tag: 'Idle' as const } }
              : {
                  state: { ...self.state, id: first, next },
                  command: check({ id: first, story: storyOf(self, first) }),
                }),
          };
        },
        Stopped: (_, { state }) => ({ state: { ...state, next: [] } }),
      },
    },
  },
});

export const FlowsView = View.make(Flows, (self) => <Body {...self} />);
