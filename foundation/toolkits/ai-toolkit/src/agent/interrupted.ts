import type { Event, Session } from '../projection/index.ts';

export const interrupted = (
  session: Session,
  at: number,
): ReadonlyArray<Event> => {
  const resting =
    session.status === 'stopped' ||
    (session.status === 'idle' && session.jobs.length === 0);
  if (resting) return [];
  return [
    {
      type: 'record',
      session: session.session,
      run: null,
      at,
      harness: session.harness,
      version: null,
      data: { type: 'interrupted' },
    },
    {
      type: 'session',
      session: session.session,
      harness: session.harness,
      status: 'stopped',
      queued: 0,
      questions: [],
      jobs: [],
    },
  ];
};
