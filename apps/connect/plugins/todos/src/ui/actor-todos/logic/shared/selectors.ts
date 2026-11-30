import type { PluginStatus } from '@kestack/connect/plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { TodosShape } from './shape.ts';

type Data = InstanceOf<typeof TodosShape>;

export const shownInstance = ({ model }: Data) =>
  model.instances.find((each) => each.id === model.picked) ??
  model.instances[0] ??
  null;

export const shownIds = (data: Data) => {
  const shown = shownInstance(data);
  return shown !== null && shown.reachable ? [shown.id] : [];
};

export const listInputOf = ({ model }: Data, id: string) => {
  const at = id.lastIndexOf('/');
  return {
    computer: id.slice(0, at),
    instance: id.slice(at + 1),
    label: model.instances.find((each) => each.id === id)?.label ?? id,
  };
};

export const whyNotShown = (status: PluginStatus | null) => {
  if (status === null) return 'hasn’t reported todos yet';
  switch (status._tag) {
    case 'Preparing':
      return 'is preparing todos';
    case 'Starting':
      return status.line === null
        ? 'is starting todos'
        : `is starting todos: ${status.line}`;
    case 'Ready':
      return 'can’t be reached';
    case 'Failed':
      return `couldn’t run todos: ${status.why}`;
    case 'Stopped':
      return 'has todos stopped';
  }
};
