import { ScheduledAnswer } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { cardIn } from './card-in.ts';

const card = cardIn(
  ScheduledAnswer,
  (planned) =>
    ({ kind: 'Planned', about: planned.scheduleId, planned }) as const,
);

export const scheduleTools = {
  schedule: card,
  schedules: null,
  reschedule: card,
  unschedule: card,
};
