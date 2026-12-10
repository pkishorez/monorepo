import type { ReactNode } from 'react';
import { Reveal, SplitText, useSlide, useTheme } from '@slides/kit';

export const grotesk =
  '"Archivo", "Helvetica Neue", Helvetica, Arial, sans-serif';
export const red = '#ff3b1f';

/** The running head: title on the left, folio on the right, a hairline under both. */
export function Folio() {
  const theme = useTheme();
  const { index } = useSlide();
  return (
    <div
      style={{
        position: 'absolute',
        left: 96,
        right: 96,
        top: 64,
        paddingBottom: 18,
        borderBottom: `2px solid ${theme.foreground}`,
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: theme.mono,
        fontSize: 20,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
      }}
    >
      <span>Rules for a slide</span>
      <span>Slides kit, field notes</span>
      <span>
        <span style={{ color: red }}>{String(index + 1).padStart(2, '0')}</span>
        {' / 08'}
      </span>
    </div>
  );
}

/** A rule: its number in red, the rule itself set big and tight, and the why underneath. */
export function Rule({
  number,
  title,
  children,
}: {
  readonly number: string;
  readonly title: string;
  readonly children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <>
      <Folio />
      <div
        style={{
          position: 'absolute',
          left: 96,
          top: 200,
          bottom: 110,
          width: 880,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            fontFamily: grotesk,
            fontWeight: 800,
            fontStretch: '75%',
            fontSize: 210,
            lineHeight: 0.8,
            color: red,
            letterSpacing: '-0.04em',
          }}
        >
          <SplitText text={number} by="char" effect="rise" />
        </div>
        <div>
          <h1
            style={{
              fontFamily: grotesk,
              fontWeight: 800,
              fontStretch: '88%',
              fontSize: 118,
              lineHeight: 0.92,
              letterSpacing: '-0.035em',
              margin: 0,
              textWrap: 'balance',
            }}
          >
            <SplitText text={title} effect="rise" delay={0.06} />
          </h1>
          <div
            style={{
              marginTop: 36,
              paddingTop: 24,
              borderTop: `2px solid ${theme.foreground}`,
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </>
  );
}

/** A note under a rule, on a step. */
export function Why({
  at,
  children,
}: {
  readonly at: number;
  readonly children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Reveal at={at} effect="left" distance={20}>
      <p
        style={{
          margin: '0 0 14px',
          fontSize: 34,
          lineHeight: 1.3,
          color: theme.muted,
          maxWidth: 780,
          fontWeight: 450,
        }}
      >
        {children}
      </p>
    </Reveal>
  );
}
