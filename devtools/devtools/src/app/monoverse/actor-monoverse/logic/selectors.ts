import type { InstanceOf } from '@kestack/kabuki/types';

import { answerOf } from '../../replica/index.js';
import { projectOf, type MonoverseShape } from './shared/index.js';

type Data = InstanceOf<typeof MonoverseShape>;

export const listProps = ({ data }: Pick<Data, 'data'>) => {
  const { value, problem } = answerOf(data.projects);
  return {
    projects: value?.projects ?? null,
    problem: problem?.message ?? null,
  };
};

export const isShowing = (held: Data) => projectOf(held) !== null;

export const projectKey = ({ model }: Data) => model.place.project ?? '';

export const projectInput = (held: Data) => ({
  root: projectOf(held)?.path ?? '',
  file: held.model.place.file,
  shots: held.model.place.shots,
});

export const projectProps = (held: Data) => {
  const { package: pkg, branch, base, mode, file, shots } = held.model.place;
  return {
    name: projectOf(held)?.name ?? null,
    package: pkg,
    branch,
    base,
    mode,
    file,
    shots,
  };
};
