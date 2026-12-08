import { DAY } from '../../../server/rpc/contract/index.ts';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const date = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export const dayOf = (at: number) => date.format(at);

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? '' : 's'}`;

export const agoOf = (at: number, now: number) => {
  const gone = Math.max(0, now - at);
  if (gone < MINUTE) return 'just now';
  if (gone < HOUR) return `${plural(Math.floor(gone / MINUTE), 'minute')} ago`;
  if (gone < DAY) return `${plural(Math.floor(gone / HOUR), 'hour')} ago`;
  return `${plural(Math.floor(gone / DAY), 'day')} ago`;
};
