import { type CSSProperties, type ReactNode, useEffect } from 'react';
import { Glow, GridLines, Noise, motion, spring, useTheme } from '@slides/kit';

/** The deck's palette, beside the theme: phosphor green does the work, blue is the second voice. */
export const C = {
  green: '#5df2a4',
  blue: '#5ab8ff',
  amber: '#ffcf6b',
  ink: '#e6f2ea',
  muted: '#7f9188',
  panel: 'rgba(8,15,11,0.92)',
  edge: 'rgba(93,242,164,0.30)',
  faint: 'rgba(93,242,164,0.12)',
};

const FONTS =
  'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&family=JetBrains+Mono:wght@300..800&display=swap';

/**
 * The kit's `fonts` asks Google for ital,wght@0,300..900;1,300..900, which Google refuses (400)
 * for families without italics or that range, such as Space Grotesk and JetBrains Mono.
 * So the deck loads its own fonts here, once.
 */
function Fonts() {
  useEffect(() => {
    if (document.querySelector('link[data-actors-fonts]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS;
    link.dataset.actorsFonts = '';
    document.head.append(link);
  }, []);
  return null;
}

/** The terminal room every slide sits in: a faint grid, one glow, grain. */
export function Backdrop({
  x = '82%',
  y = '8%',
  color,
  floor = false,
  glow = 0.16,
}: {
  readonly x?: string;
  readonly y?: string;
  readonly color?: string;
  readonly floor?: boolean;
  readonly glow?: number;
}) {
  return (
    <>
      <Fonts />
      <GridLines size={64} color="rgba(93,242,164,0.05)" />
      {floor && (
        <GridLines size={96} color="rgba(93,242,164,0.16)" perspective />
      )}
      <Glow x={x} y={y} color={color} opacity={glow} size={1100} />
      <Noise opacity={0.07} />
    </>
  );
}

/** A mono label with a prompt, the eyebrow of this deck. */
export function Prompt({
  children,
  color = C.green,
  style,
}: {
  readonly children: ReactNode;
  readonly color?: string;
  readonly style?: CSSProperties;
}) {
  const theme = useTheme();
  return (
    <div
      style={{
        fontFamily: theme.mono,
        fontSize: 26,
        color,
        letterSpacing: '0.04em',
        ...style,
      }}
    >
      <span style={{ opacity: 0.55 }}>~/kabuki $ </span>
      {children}
    </div>
  );
}

const lit = {
  backgroundColor: 'rgba(93,242,164,0.13)',
  borderColor: 'rgba(93,242,164,1)',
  boxShadow:
    '0 0 0 1px rgba(93,242,164,0.9), 0 0 70px -6px rgba(93,242,164,0.55)',
  color: '#f2fff7',
};
const calm = {
  backgroundColor: 'rgba(8,15,11,0.94)',
  borderColor: 'rgba(93,242,164,0.32)',
  boxShadow: '0 0 0 1px rgba(93,242,164,0), 0 0 70px -6px rgba(93,242,164,0)',
  color: '#e6f2ea',
};

/**
 * One box of a diagram, placed by its centre on the 1920 × 1080 canvas.
 * Give it a `morph` id and the same box on the next slide glides into place.
 */
export function Node({
  morph,
  x,
  y,
  w,
  h,
  label,
  kind,
  active = false,
  dim = false,
  size = 30,
  delay = 0,
  style,
  children,
}: {
  readonly morph?: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly label?: ReactNode;
  readonly kind?: string;
  readonly active?: boolean;
  /** true fades it far back; a number is the opacity to fade to. */
  readonly dim?: boolean | number;
  readonly size?: number;
  readonly delay?: number;
  readonly style?: CSSProperties;
  readonly children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <motion.div
      layoutId={morph}
      layout={morph ? true : undefined}
      initial={false}
      animate={{
        ...(active ? lit : calm),
        opacity: dim === true ? 0.28 : typeof dim === 'number' ? dim : 1,
      }}
      transition={{
        duration: 0.32,
        ease: [0.23, 1, 0.32, 1],
        delay,
        layout: spring.morph,
      }}
      style={{
        position: 'absolute',
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        borderWidth: 1.5,
        borderStyle: 'solid',
        borderRadius: 16,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        fontFamily: theme.mono,
        fontSize: size,
        fontWeight: 500,
        ...style,
      }}
    >
      {kind && (
        <motion.div
          layout={morph ? 'position' : undefined}
          style={{
            fontSize: Math.round(size * 0.52),
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: C.muted,
          }}
        >
          {kind}
        </motion.div>
      )}
      {label !== undefined && (
        <motion.div layout={morph ? 'position' : undefined}>{label}</motion.div>
      )}
      {children}
    </motion.div>
  );
}

/** A line between two boxes that draws itself in. */
export function Wire({
  d,
  shown = true,
  active = false,
  dashed = false,
  delay = 0,
  arrow = false,
  color,
}: {
  readonly d: string;
  readonly shown?: boolean;
  readonly active?: boolean;
  readonly dashed?: boolean;
  readonly delay?: number;
  readonly arrow?: boolean;
  readonly color?: string;
}) {
  const stroke = color ?? (active ? C.green : 'rgba(93,242,164,0.34)');
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={active ? 3 : 2}
      strokeDasharray={dashed ? '6 10' : undefined}
      markerEnd={arrow ? (active ? 'url(#head-lit)' : 'url(#head)') : undefined}
      initial={false}
      animate={
        dashed
          ? { opacity: shown ? 1 : 0, stroke }
          : { pathLength: shown ? 1 : 0, opacity: shown ? 1 : 0, stroke }
      }
      transition={{
        duration: 0.45,
        ease: [0.23, 1, 0.32, 1],
        delay: shown ? delay : 0,
      }}
      style={
        active
          ? { filter: 'drop-shadow(0 0 8px rgba(93,242,164,0.8))' }
          : undefined
      }
    />
  );
}

/** The full-canvas SVG the wires live in, with its arrowheads. */
export function Wires({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      width={1920}
      height={1080}
      viewBox="0 0 1920 1080"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'visible',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <marker
          id="head"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="9"
          markerHeight="9"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" fill="rgba(93,242,164,0.5)" />
        </marker>
        <marker
          id="head-lit"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="9"
          markerHeight="9"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" fill={C.green} />
        </marker>
      </defs>
      {children}
    </svg>
  );
}

/** A Message on the move: a pill that rides along an SVG path. */
export function Pill({
  path,
  children,
  go = true,
  color = C.blue,
  duration = 0.7,
  delay = 0,
  fade = false,
}: {
  readonly path: string;
  readonly children: ReactNode;
  readonly go?: boolean;
  readonly color?: string;
  readonly duration?: number;
  readonly delay?: number;
  readonly fade?: boolean;
}) {
  const theme = useTheme();
  return (
    <motion.div
      initial={{ offsetDistance: '0%', opacity: 0 }}
      animate={
        go
          ? {
              offsetDistance: '100%',
              opacity: fade ? [0, 1, 1, 0] : [0, 1, 1, 1],
            }
          : { offsetDistance: '0%', opacity: 0 }
      }
      transition={{ duration, ease: [0.65, 0, 0.35, 1], delay }}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        offsetPath: `path("${path}")`,
        offsetRotate: '0deg',
        padding: '10px 22px',
        borderRadius: 999,
        background: color,
        color: '#04110a',
        fontFamily: theme.mono,
        fontSize: 24,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        boxShadow: `0 0 40px -4px ${color}`,
        zIndex: 5,
      }}
    >
      {children}
    </motion.div>
  );
}
