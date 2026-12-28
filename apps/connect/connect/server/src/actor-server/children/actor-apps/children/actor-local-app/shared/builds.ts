import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Builds,
  LocalStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LocalAppShape } from '../shape.ts';

type LocalApp = InstanceOf<typeof LocalAppShape>;
type Built = Builds['history'][number];

const REMEMBERED_BUILDS = 10;
const REMEMBERED_LINES = 60;

export const withLine = (lines: ReadonlyArray<string>, line: string) =>
  [...lines, line].slice(-REMEMBERED_LINES);

export const withBuild = (
  history: ReadonlyArray<Built>,
  { startedAt, at }: { readonly startedAt: number; readonly at: number },
  size: number | null,
): ReadonlyArray<Built> =>
  [
    {
      at,
      tookMillis: at - startedAt,
      restartMillis: null,
      size,
      hasFailed: size === null,
    },
    ...history,
  ].slice(0, REMEMBERED_BUILDS);

export const isBack = ({ model, props }: Pick<LocalApp, 'model' | 'props'>) =>
  model.builds.current !== null &&
  model.recoveredAt !== null &&
  model.builds.current.builtAt >= model.recoveredAt &&
  model.builds.current.serverSha256 === props.running &&
  model.builds.history.find(({ hasFailed }) => !hasFailed)?.restartMillis ===
    null;

export const cameBack = (builds: Builds, at: number): Builds => {
  const newest = builds.history.findIndex(({ hasFailed }) => !hasFailed);
  const builtAt = builds.current?.builtAt ?? at;
  return {
    ...builds,
    history: builds.history.map((build, index) =>
      index === newest ? { ...build, restartMillis: at - builtAt } : build,
    ),
  };
};

export const statusSeen = (
  builds: Builds,
  state: LocalApp['state'],
): LocalStatus =>
  state._tag === 'Building'
    ? {
        ...builds,
        buildsWith: state.buildsWith ?? builds.buildsWith,
        building: { startedAt: state.startedAt, lines: state.lines },
      }
    : { ...builds, building: null };
