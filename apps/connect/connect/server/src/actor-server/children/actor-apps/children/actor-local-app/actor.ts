import type { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import { build, keep, operations, recover } from './effects.ts';
import { LocalAppShape } from './shape.ts';
import {
  cameBack,
  isBack,
  statusSeen,
  withBuild,
  withLine,
} from './shared/index.ts';

const became = (
  builds: Builds,
  state: InstanceOf<typeof LocalAppShape>['state'],
) => ({
  model: { builds },
  state,
  emit: { _tag: 'Changed' as const, status: statusSeen(builds, state) },
});

const building = (startedAt: number) => ({
  _tag: 'Building' as const,
  startedAt,
  buildsWith: null,
  lines: [],
});

export const LocalApp = LocalAppShape.build({
  init: ({ id }) => ({
    model: {
      id,
      builds: { current: null, buildsWith: null, problem: null, history: [] },
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ builds }, { at }) =>
          builds.current === null && builds.problem === null
            ? became(builds, building(at))
            : became(builds, { _tag: 'Resting' }),
      },
      workers: { recover: { run: recover } },
    },
    Resting: {
      on: {
        ReloadAsked: (_, { model, at }) => became(model.builds, building(at)),
        CameBack: (_, { model, state, at }) =>
          became(cameBack(model.builds, at), state),
      },
      workers: {
        keep: {
          each: ({ model }) => [JSON.stringify(model.builds)],
          run: keep,
        },
        cameBack: {
          each: (self) => (isBack(self) ? ['back'] : []),
          run: (self) => self.send({ _tag: 'CameBack' }),
        },
      },
    },
    Building: {
      on: {
        Chosen: ({ buildsWith }, { model, state }) =>
          became(model.builds, { ...state, buildsWith }),
        LineSaid: ({ line }, { model, state }) =>
          became(model.builds, {
            ...state,
            lines: withLine(state.lines, line),
          }),
        Built: (
          { serverSha256, uiSha256, size },
          { model: { builds }, state, at },
        ) =>
          became(
            {
              current: { serverSha256, uiSha256, builtAt: at },
              buildsWith: state.buildsWith,
              problem: null,
              history: withBuild(
                builds.history,
                { startedAt: state.startedAt, at },
                size,
              ),
            },
            { _tag: 'Resting' },
          ),
        BuildFailed: ({ why }, { model: { builds }, state, at }) =>
          became(
            {
              ...builds,
              buildsWith: state.buildsWith ?? builds.buildsWith,
              problem: { why, lines: state.lines },
              history: withBuild(
                builds.history,
                { startedAt: state.startedAt, at },
                null,
              ),
            },
            { _tag: 'Resting' },
          ),
        StopAsked: (_, { model }) => became(model.builds, { _tag: 'Resting' }),
      },
      workers: {
        build: { each: ({ state }) => [`${state.startedAt}`], run: build },
      },
    },
  },
});
