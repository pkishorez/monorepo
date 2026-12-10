import type { ReactNode } from 'react';
import { Reveal, SplitText, useSlide, useTheme } from '@slides/kit';

export const display = '"Orbitron", ui-sans-serif, sans-serif';
export const pink = '#ff2fb4';
export const cyan = '#35e9ff';

/** The HUD: a channel name top-left, the track counter top-right. */
export function Hud({ channel }: { readonly channel: string }) {
  const theme = useTheme();
  const { index } = useSlide();
  const style = {
    position: 'absolute',
    top: 64,
    fontFamily: theme.mono,
    fontSize: 24,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: cyan,
  } as const;
  return (
    <>
      <div style={{ ...style, left: 110 }}>
        <span style={{ color: pink }}>●</span> REC · {channel}
      </div>
      <div style={{ ...style, right: 110 }}>
        TRK {String(index + 1).padStart(2, '0')}/08 · 2026
      </div>
    </>
  );
}

/** A headline in the sky, above the floor where the data stands. */
export function Headline({
  kicker,
  title,
  children,
}: {
  readonly kicker: string;
  readonly title: string;
  readonly children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <div style={{ position: 'absolute', left: 110, top: 150, width: 1300 }}>
      <div
        style={{
          fontFamily: theme.mono,
          fontSize: 26,
          letterSpacing: '0.24em',
          color: pink,
          textTransform: 'uppercase',
        }}
      >
        {kicker}
      </div>
      <h1
        style={{
          fontFamily: display,
          fontWeight: 800,
          fontSize: 78,
          lineHeight: 1.04,
          letterSpacing: '0.02em',
          textTransform: 'uppercase',
          margin: '18px 0 0',
          textShadow: `0 0 28px rgba(255,47,180,0.55)`,
        }}
      >
        <SplitText text={title} effect="rise" />
      </h1>
      {children}
    </div>
  );
}

/** A readout line that lights up on a step. */
export function Readout({
  at,
  children,
}: {
  readonly at: number;
  readonly children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Reveal at={at} effect="left" distance={18}>
      <div
        style={{
          marginTop: 22,
          fontFamily: theme.mono,
          fontSize: 34,
          color: theme.foreground,
          letterSpacing: '0.02em',
        }}
      >
        <span style={{ color: cyan }}>&gt; </span>
        {children}
      </div>
    </Reveal>
  );
}
