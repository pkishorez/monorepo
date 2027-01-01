import type { AgentSeen } from '../../../../replica/index.ts';

type Usage = AgentSeen['usage'];

type Window = NonNullable<Usage>['windows'][number];

const DAY = 24 * 60 * 60 * 1000;

const SPANS = {
  now: 'now',
  week: 'this week',
  month: 'this month',
} as const satisfies Record<Window['span'], string>;

const HOUR_AND_MINUTE = { hour: '2-digit', minute: '2-digit' } as const;

const isSameDay = (one: number, other: number) =>
  new Date(one).toDateString() === new Date(other).toDateString();

export const whenLine = (at: number, now: number) => {
  const time = new Date(at).toLocaleTimeString('en-GB', HOUR_AND_MINUTE);
  if (isSameDay(at, now)) return time;
  const day = new Date(at).toLocaleDateString(
    'en-GB',
    at - now < 6 * DAY
      ? { weekday: 'short' }
      : { day: 'numeric', month: 'short' },
  );
  return `${day}, ${time}`;
};

const isUsedUp = ({ left }: Window) => left <= 0;

const isForAll = ({ about }: Window) => about === null;

const windowsNow = (usage: Usage, now: number): ReadonlyArray<Window> =>
  (usage?.windows ?? []).map((window) =>
    window.fullAt !== null && window.fullAt <= now
      ? { ...window, left: 100, fullAt: null }
      : window,
  );

export const usedUpLine = (usage: Usage, now: number) => {
  const usedUp = windowsNow(usage, now).filter(
    (window) => isForAll(window) && isUsedUp(window),
  );
  if (usedUp.length === 0) return null;
  const until = Math.max(...usedUp.map(({ fullAt }) => fullAt ?? 0));
  return until === 0 ? 'Used up' : `Used up until ${whenLine(until, now)}`;
};

const percentLeft = ({ left }: Window) => `${Math.round(left)}% left`;

const leastLeft = (usage: Usage, now: number) =>
  windowsNow(usage, now)
    .filter(isForAll)
    .reduce<Window | null>(
      (least, window) =>
        least === null || window.left < least.left ? window : least,
      null,
    );

export const leftLine = (usage: Usage, now: number) => {
  const least = leastLeft(usage, now);
  if (least === null) return null;
  const left = percentLeft(least);
  return least.span === 'now' ? left : `${left} ${SPANS[least.span]}`;
};

export const shortLeft = (usage: Usage, now: number) => {
  if (usedUpLine(usage, now) !== null) return 'Used up';
  const least = leastLeft(usage, now);
  return least === null ? null : percentLeft(least);
};

const windowName = ({ span, about }: Window) => {
  const when = SPANS[span];
  return about === null
    ? `${when.charAt(0).toUpperCase()}${when.slice(1)}`
    : `${about} ${when}`;
};

export const usageRows = (usage: Usage, now: number) =>
  windowsNow(usage, now).map((window) => ({
    name: windowName(window),
    left: Math.round(window.left),
    line: isUsedUp(window) ? 'Used up' : percentLeft(window),
    full:
      window.fullAt === null
        ? null
        : `Full again ${isSameDay(window.fullAt, now) ? 'at' : 'on'} ${whenLine(window.fullAt, now)}`,
  }));

export const extraLine = (usage: Usage) => {
  const extra = usage?.extra ?? null;
  if (extra === null) return null;
  const { used, limit, currency } = extra;
  const money = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    trailingZeroDisplay: 'stripIfInteger',
  });
  return limit === null
    ? money.format(used)
    : `${money.format(used)} of ${money.format(limit)}`;
};
