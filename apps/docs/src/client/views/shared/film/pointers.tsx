import { motion } from 'motion/react';
import { FADE, GLIDE, Line, Part, type Spot } from './film.tsx';

export function Spotlight({
  at: [x, y],
  size: [width, height],
  isShown,
  after = 0,
}: {
  readonly at: Spot;
  readonly size: readonly [width: number, height: number];
  readonly isShown: boolean;
  readonly after?: number;
}) {
  return (
    <motion.rect
      x={-width / 2 - 5}
      y={-height / 2 - 5}
      width={width + 10}
      height={height + 10}
      rx={Math.min(18, height / 3 + 5)}
      fill="none"
      stroke="var(--foreground)"
      strokeWidth="2.5"
      initial={false}
      animate={{ x, y, scale: isShown ? 1 : 1.03, opacity: isShown ? 1 : 0 }}
      transition={{
        ...GLIDE,
        delay: isShown ? after : 0,
        opacity: { ...FADE, delay: isShown ? after : 0 },
      }}
    />
  );
}

export function Arrow({
  from,
  to,
  isShown,
}: {
  readonly from: Spot;
  readonly to: Spot;
  readonly isShown: boolean;
}) {
  const turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const wing = (by: number) =>
    `${to[0] - 9 * Math.cos(turn + by)} ${to[1] - 9 * Math.sin(turn + by)}`;
  return (
    <>
      <Line from={from} to={to} isShown={isShown} ink="var(--foreground)" />
      <motion.path
        d={`M${wing(0.6)}L${to[0]} ${to[1]}L${wing(-0.6)}`}
        fill="none"
        stroke="var(--foreground)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ opacity: isShown ? 1 : 0 }}
        transition={{ duration: 0.2, delay: isShown ? 0.7 : 0 }}
      />
    </>
  );
}

export function Tick({
  at: [x, y],
  isShown,
}: {
  readonly at: Spot;
  readonly isShown: boolean;
}) {
  return (
    <Part at={[x, y]} isShown={isShown}>
      <circle r="12" fill="var(--foreground)" />
      <path
        d="M-5 0.5L-1.5 4L5 -4"
        fill="none"
        stroke="var(--background)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Part>
  );
}

export function Cross({
  at,
  isShown,
}: {
  readonly at: Spot;
  readonly isShown: boolean;
}) {
  return (
    <Part at={at} isShown={isShown}>
      <circle r="12" fill="var(--rose)" />
      <path
        d="M-4 -4L4 4M4 -4L-4 4"
        fill="none"
        stroke="var(--background)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </Part>
  );
}
