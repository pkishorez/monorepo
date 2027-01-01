import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { type Colour, ON_COLOUR, soft, strong } from '../colours/index.ts';

export const GLIDE = { duration: 0.9, ease: [0.74, 0, 0.2, 1] } as const;
export const FADE = { duration: 0.5, ease: 'easeInOut' } as const;

const SWAP = { duration: 0.3, ease: 'easeInOut' } as const;

export type Spot = readonly [x: number, y: number];
export type Fill = Colour | `${Colour}-soft` | 'panel' | 'card' | 'none';

export function Film({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 400 320"
      className="size-full overflow-visible [text-rendering:geometricPrecision]"
    >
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
    <AnimatePresence initial={false}>
      <motion.g
        key={children}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { ...SWAP, delay: 0.2 } }}
        exit={{ opacity: 0, transition: SWAP }}
      >
        <text
          x={at[0]}
          y={at[1]}
          dy="0.36em"
          textAnchor={align}
          fontSize={size}
          className="font-semibold tracking-[-0.015em] transition-[fill] duration-700"
          style={{ fill: ink }}
        >
          {children}
        </text>
      </motion.g>
    </AnimatePresence>
  );
}

export function Slab({
  size: [width, height],
  fill,
  edge,
  isDashed = false,
  says,
  textSize,
}: {
  readonly size: readonly [width: number, height: number];
  readonly fill: Fill;
  readonly edge?: string;
  readonly isDashed?: boolean;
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
        className="transition-[fill,stroke,stroke-dasharray,x,y,width,height] duration-900 ease-[cubic-bezier(0.74,0,0.2,1)]"
        style={{
          fill: paint(fill),
          stroke: edge ?? 'transparent',
          strokeDasharray: isDashed ? '5 5' : '5 0',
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

export function Shake({
  when,
  after = 0,
  children,
}: {
  readonly when: boolean;
  readonly after?: number;
  readonly children: ReactNode;
}) {
  return (
    <motion.g
      initial={false}
      animate={{ x: when ? [0, -6, 6, -5, 5, -2, 0] : 0 }}
      transition={{
        duration: 0.55,
        ease: 'easeInOut',
        delay: when ? after : 0,
      }}
    >
      {children}
    </motion.g>
  );
}
