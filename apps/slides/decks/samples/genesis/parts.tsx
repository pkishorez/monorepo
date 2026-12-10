import type { ReactNode } from 'react';
import { Counter, Reveal, SplitText, useSlide, useTheme } from '@slides/kit';

export const serif = '"Instrument Serif", Georgia, serif';

/** Where each slide sits on the 16.6 ms clock. */
const clock = [0, 0.2, 1.8, 3.9, 6.2, 9.4, 13.1, 16.6, 16.6];

const chapters = [
  'Prologue',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'Epilogue',
];

/** The top bar: the chapter on the left, the frame clock on the right. Same on every slide, so it never moves. */
export function Chrome({ name }: { readonly name: string }) {
  const theme = useTheme();
  const { index } = useSlide();
  const caption = {
    position: 'absolute',
    top: 72,
    fontFamily: theme.mono,
    fontSize: 20,
    letterSpacing: '0.28em',
    textTransform: 'uppercase',
    color: theme.muted,
  } as const;
  return (
    <>
      <div style={{ ...caption, left: 120 }}>
        <span style={{ color: theme.accent }}>{chapters[index]}</span>
        <span style={{ margin: '0 18px', opacity: 0.5 }}>/</span>
        {name}
      </div>
      <div style={{ ...caption, right: 120 }}>
        t ={' '}
        <Counter
          from={clock[Math.max(0, index - 1)] ?? 0}
          to={clock[index] ?? 0}
          decimals={1}
          duration={0.9}
          style={{ color: theme.foreground }}
        />{' '}
        ms
      </div>
    </>
  );
}

/** A dark wash from the left so type reads over the particles. */
export function Shade({
  side = 'left',
}: {
  readonly side?: 'left' | 'bottom';
}) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background:
          side === 'left'
            ? 'linear-gradient(90deg, rgba(5,4,10,0.82) 0%, rgba(5,4,10,0.55) 34%, transparent 62%)'
            : 'linear-gradient(0deg, rgba(5,4,10,0.85) 0%, rgba(5,4,10,0.4) 30%, transparent 55%)',
      }}
    />
  );
}

/** The headline: a big serif line that rises in word by word. */
export function Line({
  children,
  size = 112,
  delay = 0,
}: {
  readonly children: string;
  readonly size?: number;
  readonly delay?: number;
}) {
  return (
    <h1
      style={{
        fontFamily: serif,
        fontWeight: 400,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: '-0.015em',
        margin: 0,
        textWrap: 'balance',
      }}
    >
      <SplitText text={children} effect="blur" delay={delay} />
    </h1>
  );
}

/** Body copy that appears on a step. */
export function Beat({
  at,
  children,
}: {
  readonly at: number;
  readonly children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Reveal at={at} effect="rise">
      <p
        style={{
          margin: '28px 0 0',
          fontSize: 38,
          lineHeight: 1.35,
          color: theme.muted,
          maxWidth: 780,
          textWrap: 'pretty',
        }}
      >
        {children}
      </p>
    </Reveal>
  );
}

/** The text column on the left of a slide. */
export function Column({
  children,
  bottom = false,
}: {
  readonly children: ReactNode;
  readonly bottom?: boolean;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: 120,
        top: bottom ? undefined : 0,
        bottom: bottom ? 140 : 0,
        width: 860,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: bottom ? 'flex-end' : 'center',
      }}
    >
      {children}
    </div>
  );
}
