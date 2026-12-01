import type { InstanceOf } from '@kestack/kabuki/types';
import {
  cloudReason,
  type Route,
  type Computer,
  findComputer,
  pluginTitle,
  reachable,
} from '../../../../logic/shared/index.ts';
import type { Adding, Docker, NameProblem } from './shape.ts';
import type { ComputerShape } from './shape.ts';

type Data = InstanceOf<typeof ComputerShape>;

export const savedOf = ({ data }: Data) => data.saved.value;

export const computerOf = (data: Data) =>
  findComputer(savedOf(data), data.model.id);

export const onlineOf = (data: Data) => {
  const computer = computerOf(data);
  return computer !== null && reachable(savedOf(data), computer);
};

export const sectionsOf = (data: Data) => {
  const computer = computerOf(data);
  if (computer === null) return [];
  const saved = savedOf(data);
  const named = new Set([
    ...saved.plugins.map(({ name }) => name),
    ...computer.instances.map(({ plugin }) => plugin),
  ]);
  return [...named].map((plugin) => ({
    plugin,
    title: pluginTitle(plugin),
    instances: computer.instances.filter((each) => each.plugin === plugin),
  }));
};

export const openOf = (route: Route, id: string) =>
  route._tag === 'Status' && route.id === id
    ? { plugin: route.plugin, instance: route.instance }
    : null;

export const takenOf = (data: Data, plugin: string) =>
  computerOf(data)
    ?.instances.filter((each) => each.plugin === plugin)
    .map(({ name }) => name) ?? [];

export const startingName = (data: Data, plugin: string) =>
  takenOf(data, plugin).includes(DEFAULT_INSTANCE) ? '' : DEFAULT_INSTANCE;

export const firstPlugin = (data: Data) =>
  savedOf(data).plugins[0]?.name ?? 'todos';

export const nameProblemOf = (data: Data, adding: Adding) =>
  nameProblem(adding.name, takenOf(data, adding.plugin));

export const shownProblemOf = (data: Data, adding: Adding) =>
  adding.checked && !adding.pending ? nameProblemOf(data, adding) : null;

export const dockerFor = (data: Data) => {
  const computer = computerOf(data);
  if (computer === null) return 'unknown' as const;
  return onlineOf(data) ? dockerOf(computer) : ('unknown' as const);
};

export const addReason = (data: Data) =>
  cloudReason(savedOf(data), 'Adding an Instance');

const DEFAULT_INSTANCE = 'default';

const NAME = /^[a-z0-9-]+$/;
export const NAME_MAX = 40;

const suggestName = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, NAME_MAX);

const nameProblem = (
  name: string,
  taken: ReadonlyArray<string>,
): NameProblem | null => {
  if (name === '') return { _tag: 'Empty' };
  if (!NAME.test(name) || name.length > NAME_MAX) {
    const suggestion = suggestName(name);
    return {
      _tag: 'Shape',
      suggestion: suggestion === '' ? 'work' : suggestion,
    };
  }
  if (taken.includes(name)) return { _tag: 'Taken' };
  return null;
};

const dockerOf = (computer: Computer): Docker => {
  const docker = computer.instances.filter(
    (each) => each.runner === 'docker' && each.running,
  );
  if (
    docker.some(
      (each) =>
        each.status?._tag === 'Failed' && /docker/i.test(each.status.why),
    )
  )
    return 'missing';
  if (docker.some((each) => each.status?._tag === 'Ready')) return 'running';
  return 'unknown';
};
