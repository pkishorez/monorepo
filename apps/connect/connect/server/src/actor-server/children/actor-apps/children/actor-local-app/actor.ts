import type { Builds } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import { build, cameBackNow, keep, operations, recover } from './effects.ts';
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
      recoveredAt: null,
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ builds, now }) => ({
          ...became(
            builds,
            builds.current === null ? building(now) : { _tag: 'Resting' },
          ),
          model: { builds, recoveredAt: now },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Resting: {
      on: {
        ReloadAsked: ({ now }, { model }) =>
          became(model.builds, building(now)),
        CameBack: ({ now }, { model, state }) =>
          became(cameBack(model.builds, now), state),
      },
      workers: {
        keep: {
          each: ({ model }) => [JSON.stringify(model.builds)],
          run: keep,
        },
        cameBack: {
          each: (self) => (isBack(self) ? ['back'] : []),
          run: cameBackNow,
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
          { serverSha256, uiSha256, size, now },
          { model: { builds }, state },
        ) =>
          became(
            {
              current: { serverSha256, uiSha256, builtAt: now },
              buildsWith: state.buildsWith,
              problem: null,
              history: withBuild(
                builds.history,
                { startedAt: state.startedAt, at: now },
                size,
              ),
            },
            { _tag: 'Resting' },
          ),
        BuildFailed: ({ why, now }, { model: { builds }, state }) =>
          became(
            {
              ...builds,
              buildsWith: state.buildsWith ?? builds.buildsWith,
              problem: { why, lines: state.lines },
              history: withBuild(
                builds.history,
                { startedAt: state.startedAt, at: now },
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
