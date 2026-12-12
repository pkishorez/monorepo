export const RUN_NOW = 'Do your job now, as your instructions say.';

const SCHEDULED = 'This is your scheduled run';

export const scheduledRun = (slot: number) =>
  `${SCHEDULED} for ${new Date(slot).toString()}. ${RUN_NOW}`;

export const askedOf = (next: string) => {
  if (next === RUN_NOW)
    return { type: 'note', text: 'Started by hand.' } as const;
  if (next.startsWith(SCHEDULED))
    return { type: 'note', text: 'Started on its schedule.' } as const;
  return { type: 'prompt', text: next } as const;
};
