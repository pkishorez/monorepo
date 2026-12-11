import type { Computer, Session } from './transport.js';

export type Working = 'works' | 'broken' | 'settling';

const isReady = ({ status }: Computer) =>
  status === undefined || status === null || status._tag === 'Ready';

export const whyOf = ({ online, status }: Computer): string | null =>
  online && status?._tag === 'Failed' ? status.why : null;

const isStopped = ({ status }: Computer) => status?._tag === 'Stopped';

export const workingOf = ({ computers }: Session): Working => {
  if (computers.length === 0) return 'works';
  if (computers.some((computer) => !computer.online || isReady(computer)))
    return 'works';
  if (computers.every(isStopped)) return 'works';
  return computers.every(
    (computer) => whyOf(computer) !== null || isStopped(computer),
  )
    ? 'broken'
    : 'settling';
};
