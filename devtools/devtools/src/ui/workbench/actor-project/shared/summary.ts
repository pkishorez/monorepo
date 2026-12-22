import type { WorkbenchInstance } from '../../replica/index.js';

type Tone = 'ready' | 'busy' | 'failed' | 'idle';

export interface Summary {
  readonly tone: Tone;
  readonly running: number;
  readonly text: string;
}

export const isUp = ({ status }: Pick<WorkbenchInstance, 'status'>) =>
  status === 'Running' || status === 'Starting';

export const summary = (
  instances: ReadonlyArray<Pick<WorkbenchInstance, 'status'>>,
): Summary => {
  const count = (status: WorkbenchInstance['status']) =>
    instances.filter((instance) => instance.status === status).length;
  const [running, starting, failed] = [
    count('Running'),
    count('Starting'),
    count('Failed'),
  ];
  const said = [
    failed > 0 ? `${failed} failed` : null,
    starting > 0 ? `${starting} starting` : null,
    running > 0 ? `${running} running` : null,
  ].filter((part) => part !== null);
  return {
    tone:
      failed > 0
        ? 'failed'
        : starting > 0
          ? 'busy'
          : running > 0
            ? 'ready'
            : 'idle',
    running,
    text: said.length === 0 ? 'Not running' : said.join(', '),
  };
};
