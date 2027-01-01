import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { type Colour, ON_COLOUR, soft, strong } from '../colours/index.ts';

const GLIDE = { duration: 1, ease: [0.65, 0, 0.35, 1] } as const;
const FADE = { duration: 0.6, ease: 'easeInOut' } as const;

export type Spot = readonly [x: number, y: number];
export type Fill = Colour | `${Colour}-soft` | 'card' | 'none';

export function Film({ children }: { readonly children: ReactNode }) {
  return (
    <svg viewBox="0 0 320 180" className="size-full overflow-visible">
      {children}
    </svg>
  );
}

export function Part({
  at,
  isShown = true,
  size = 1,
  after = 0,
  children,
}: {
  readonly at: Spot;
  readonly isShown?: boolean;
  readonly size?: number;
  readonly after?: number;
  readonly children: ReactNode;
}) {
  const [x, y] = at;
  return (
    <motion.g
      initial={false}
      animate={{ x, y, scale: isShown ? size : 0.94, opacity: isShown ? 1 : 0 }}
      transition={{
        ...GLIDE,
        delay: after,
        opacity: { ...FADE, delay: after },
      }}
    >
      {children}
    </motion.g>
  );
}

const isSoft = (fill: Fill): fill is `${Colour}-soft` => fill.endsWith('-soft');
const isStrong = (fill: Fill): fill is Colour =>
  !isSoft(fill) && fill !== 'card' && fill !== 'none';
const paint = (fill: Fill) => {
  if (fill === 'card') return 'var(--card)';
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
        rx={Math.min(12, height / 3)}
        strokeWidth="2"
        className="transition-[fill,stroke] duration-700 ease-in-out"
        style={{
          fill: paint(fill),
          stroke: edge ?? (fill === 'card' ? 'var(--line)' : 'transparent'),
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
