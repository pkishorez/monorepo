import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { type Colour, ON_COLOUR, soft, strong } from '../colours/index.ts';

const GLIDE = { duration: 0.9, ease: [0.74, 0, 0.2, 1] } as const;
const FADE = { duration: 0.5, ease: 'easeInOut' } as const;

export type Spot = readonly [x: number, y: number];
export type Fill = Colour | `${Colour}-soft` | 'panel' | 'card' | 'none';

export function Film({ children }: { readonly children: ReactNode }) {
  return (
    <svg viewBox="0 0 320 220" className="size-full overflow-visible">
      {children}
    </svg>
  );
}

export function Part({
  at,
  isShown = true,
  isQuiet = false,
  size = 1,
  after = 0,
  children,
}: {
  readonly at: Spot;
  readonly isShown?: boolean;
  readonly isQuiet?: boolean;
  readonly size?: number;
  readonly after?: number;
  readonly children: ReactNode;
}) {
  const [x, y] = at;
  return (
    <motion.g
      initial={false}
      animate={{
        x,
        y,
        scale: isShown ? size : 0.94,
        opacity: isShown ? (isQuiet ? 0.3 : 1) : 0,
      }}
      transition={{
        ...GLIDE,
        delay: isShown ? after : 0,
        opacity: { ...FADE, delay: isShown ? after : 0 },
      }}
    >
      {children}
    </motion.g>
  );
}

const isSoft = (fill: Fill): fill is `${Colour}-soft` => fill.endsWith('-soft');
const isStrong = (fill: Fill): fill is Colour =>
  !isSoft(fill) && fill !== 'panel' && fill !== 'card' && fill !== 'none';
const paint = (fill: Fill) => {
  if (fill === 'card') return 'var(--card)';
  if (fill === 'panel') return 'var(--panel)';
  if (fill === 'none') return 'transparent';
  return isSoft(fill) ? soft(fill.slice(0, -5) as Colour) : strong(fill);
};

export function Words({
  children,
  at = [0, 0],
  size = 16,
  ink = 'var(--foreground)',
  align = 'middle',
}: {
  readonly children: string;
  readonly at?: Spot;
  readonly size?: number;
  readonly ink?: string;
  readonly align?: 'start' | 'middle' | 'end';
}) {
  return (
    <text
      x={at[0]}
      y={at[1]}
      dy="0.36em"
      textAnchor={align}
      fontSize={size}
      className="font-loud transition-[fill] duration-700"
      style={{ fill: ink }}
    >
      {children}
    </text>
  );
}

export function Slab({
  size: [width, height],
  fill,
  edge,
  says,
  textSize,
}: {
  readonly size: readonly [width: number, height: number];
  readonly fill: Fill;
  readonly edge?: string;
  readonly says?: string;
  readonly textSize?: number;
}) {
  return (
    <>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx={Math.min(14, height / 3)}
        strokeWidth="2"
        className="transition-[fill,stroke] duration-700 ease-in-out"
        style={{
          fill: paint(fill),
          stroke: edge ?? 'transparent',
        }}
      />
      {says !== undefined && (
        <Words
          ink={isStrong(fill) ? ON_COLOUR : 'var(--foreground)'}
          {...(textSize !== undefined && { size: textSize })}
        >
          {says}
        </Words>
      )}
    </>
  );
}

export function Line({
  from,
  to,
  isShown = true,
  ink = 'var(--line)',
}: {
  readonly from: Spot;
  readonly to: Spot;
  readonly isShown?: boolean;
  readonly ink?: string;
}) {
  return (
    <motion.path
      d={`M${from[0]} ${from[1]}L${to[0]} ${to[1]}`}
      fill="none"
      stroke={ink}
      strokeWidth="2.5"
      strokeLinecap="round"
      initial={false}
      animate={{ pathLength: isShown ? 1 : 0, opacity: isShown ? 1 : 0 }}
      transition={{ ...GLIDE, opacity: { duration: 0.2 } }}
    />
  );
}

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
      animate={{ x, y, scale: isShown ? 1 : 1.08, opacity: isShown ? 1 : 0 }}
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
