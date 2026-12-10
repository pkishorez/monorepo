import type { ReactNode } from 'react';
import { Morph, useSlide, useTheme } from '@slides/kit';

/** The small "Orbit" mark in the top-left corner. Same Morph id as the cover title, so the title shrinks into it. */
export function Brand() {
  const theme = useTheme();
  return (
    <Morph
      id="brand"
      style={{ position: 'absolute', left: 96, top: 72, zIndex: 5 }}
    >
      <div
        style={{
          fontFamily: theme.display,
          fontSize: 30,
          fontWeight: 600,
          letterSpacing: '0.02em',
          lineHeight: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <Ring size={30} />
        Orbit
      </div>
    </Morph>
  );
}

/** A planet-and-ring glyph drawn in SVG. */
export function Ring({ size }: { readonly size: number }) {
  const theme = useTheme();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="9" fill={theme.accent} />
      <ellipse
        cx="20"
        cy="20"
        rx="18"
        ry="6.5"
        fill="none"
        stroke={theme.accent2}
        strokeWidth="2.4"
        transform="rotate(-24 20 20)"
      />
    </svg>
  );
}

/** Slide counter in the top-right corner, styled like a mission clock. */
export function Mark({ children }: { readonly children?: ReactNode }) {
  const theme = useTheme();
  const { index } = useSlide();
  return (
    <div
      style={{
        position: 'absolute',
        right: 96,
        top: 78,
        fontFamily: theme.mono,
        fontSize: 22,
        letterSpacing: '0.2em',
        color: theme.muted,
        textTransform: 'uppercase',
        zIndex: 5,
      }}
    >
      {children ?? `T+${String(index).padStart(2, '0')}`}
    </div>
  );
}

/** A soft dark wash so text stays readable over 3D. */
export function Scrim({
  from = 'left',
  strength = 0.85,
}: {
  readonly from?: 'left' | 'right' | 'bottom' | 'center';
  readonly strength?: number;
}) {
  const shade = `rgba(3,5,16,${strength})`;
  const background =
    from === 'center'
      ? `radial-gradient(ellipse 60% 55% at 50% 50%, ${shade}, transparent 75%)`
      : from === 'bottom'
        ? `linear-gradient(to top, ${shade} 0%, ${shade} 18%, transparent 55%)`
        : `linear-gradient(to ${from === 'left' ? 'right' : 'left'}, ${shade} 0%, ${shade} 30%, transparent 70%)`;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background,
        pointerEvents: 'none',
      }}
    />
  );
}
