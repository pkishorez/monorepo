import { ScheduledAnswer } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { cardIn } from './card-in.ts';

const card = cardIn(
  ScheduledAnswer,
  (planned) =>
    ({ kind: 'Planned', about: planned.scheduleId, planned }) as const,
);

export const scheduleTools = {
  schedule: { title: 'Schedule something', card },
  schedules: { title: 'Look at what is scheduled', card: null },
  reschedule: { title: 'Change what is scheduled', card },
  unschedule: { title: 'Remove something scheduled', card },
};
