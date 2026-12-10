import type { CSSProperties, ReactNode } from 'react';
import { Marquee } from '@slides/kit';

// The kit asks Google Fonts for `ital,wght@…300..900` only, so Fraunces would
// arrive without its optical-size axis and look heavy at display sizes. Load it
// here with every axis instead.
if (
  typeof document !== 'undefined' &&
  document.getElementById('kinetic-fraunces') === null
) {
  const link = document.createElement('link');
  link.id = 'kinetic-fraunces';
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,0..100,0..1;1,9..144,100..900,0..100,0..1&display=swap';
  document.head.append(link);
}

export const paper = '#f1ece2';
export const ink = '#151311';
export const red = '#e2321f';
export const muted = '#6f685e';
export const rule = 'rgba(21,19,17,0.18)';

export const serif: CSSProperties = {
  fontFamily: '"Fraunces", Georgia, serif',
  fontOpticalSizing: 'auto',
  fontWeight: 380,
  letterSpacing: '-0.035em',
  wordSpacing: '0.06em',
  lineHeight: 0.9,
};

export const italic: CSSProperties = {
  ...serif,
  fontStyle: 'italic',
  fontVariationSettings: '"SOFT" 100, "WONK" 1',
};

export const mono: CSSProperties = {
  fontFamily: '"Geist Mono", ui-monospace, monospace',
  fontSize: 22,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
};

/** The magazine running head: masthead, section, page number. */
export function Folio({
  section,
  page,
}: {
  readonly section: string;
  readonly page: number;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 52,
        left: 120,
        right: 120,
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        alignItems: 'end',
        paddingBottom: 18,
        borderBottom: `2px solid ${ink}`,
        ...mono,
        color: ink,
      }}
    >
      <span
        style={{
          ...italic,
          fontSize: 38,
          letterSpacing: '-0.02em',
          textTransform: 'none',
          lineHeight: 1,
        }}
      >
        Kinetic
      </span>
      <span style={{ color: muted }}>{section}</span>
      <span style={{ textAlign: 'right' }}>
        <span style={{ color: red }}>{String(page).padStart(2, '0')}</span> / 10
      </span>
    </div>
  );
}

export function Footnote({
  children,
  style,
}: {
  readonly children: ReactNode;
  readonly style?: CSSProperties;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: 120,
        bottom: 56,
        ...mono,
        fontSize: 19,
        color: muted,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** An ink band of words that runs across the page, tilted a little. */
export function Band({
  words,
  top,
  tilt = -2.5,
  duration = 40,
  background = ink,
  color = paper,
  star = red,
}: {
  readonly words: ReadonlyArray<string>;
  readonly top: number;
  readonly tilt?: number;
  readonly duration?: number;
  readonly background?: string;
  readonly color?: string;
  readonly star?: string;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: -120,
        right: -120,
        top,
        transform: `rotate(${tilt}deg)`,
        background,
        color,
        padding: '22px 0 26px',
      }}
    >
      <Marquee duration={duration}>
        {[...words, ...words].map((word, index) => (
          <span
            key={index}
            style={{
              ...italic,
              fontSize: 64,
              lineHeight: 1,
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <span style={{ padding: '0 36px' }}>{word}</span>
            <span style={{ color: star, fontStyle: 'normal', fontSize: 52 }}>
              ✱
            </span>
          </span>
        ))}
      </Marquee>
    </div>
  );
}
