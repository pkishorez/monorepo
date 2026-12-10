import type { ReactNode } from 'react';
import { Reveal, SplitText, useTheme } from '@slides/kit';

export const display = '"Fraunces", Georgia, serif';

/** A soft dark pool at the bottom-left, where the words sit. */
export function Pool() {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background:
          'radial-gradient(ellipse 60% 55% at 18% 88%, rgba(0,6,12,0.85), transparent 70%)',
      }}
    />
  );
}

/** The words of a slide, low on the left like a caption under water. */
export function Caption({
  label,
  title,
  children,
}: {
  readonly label: string;
  readonly title: string;
  readonly children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <>
      <Pool />
      <div
        style={{
          position: 'absolute',
          left: 140,
          bottom: 130,
          width: 980,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            fontFamily: theme.mono,
            fontSize: 20,
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            color: theme.accent,
          }}
        >
          <span
            style={{
              width: 56,
              height: 1,
              background: theme.accent,
              boxShadow: `0 0 12px ${theme.accent}`,
            }}
          />
          {label}
        </div>
        <h1
          style={{
            fontFamily: display,
            fontWeight: 300,
            fontStyle: 'italic',
            fontSize: 104,
            lineHeight: 1.02,
            letterSpacing: '-0.02em',
            margin: '28px 0 0',
            textWrap: 'balance',
          }}
        >
          <SplitText text={title} effect="blur" />
        </h1>
        {children}
      </div>
    </>
  );
}

/** A line that surfaces on a step. */
export function Surface({
  at,
  children,
}: {
  readonly at: number;
  readonly children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Reveal at={at} effect="blur">
      <p
        style={{
          margin: '26px 0 0',
          fontSize: 36,
          lineHeight: 1.4,
          color: theme.muted,
          maxWidth: 860,
          textWrap: 'pretty',
        }}
      >
        {children}
      </p>
    </Reveal>
  );
}
