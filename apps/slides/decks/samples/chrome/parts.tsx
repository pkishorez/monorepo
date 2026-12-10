import type { CSSProperties, ReactNode } from 'react';
import { Enter, Reveal, useTheme } from '@slides/kit';

export const display = '"Syne", ui-sans-serif, system-ui, sans-serif';

/** Liquid chrome lettering: a cold mirror gradient with a dark horizon line through the middle. */
export const chrome: CSSProperties = {
  backgroundImage:
    'linear-gradient(180deg, #ffffff 0%, #c9ccd6 38%, #4a4d58 50%, #1c1d24 52%, #8e93a3 70%, #f4f5f9 100%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
};

/** An oil-slick gradient for the one accent word. */
export const slick: CSSProperties = {
  backgroundImage:
    'linear-gradient(100deg, #9be7ff 0%, #c6a8ff 35%, #ffb3e1 65%, #ffe3a3 100%)',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
};

/** Small caps label at the top-left, the product name at the top-right. */
export function Mast({ label }: { readonly label: string }) {
  const theme = useTheme();
  const style = {
    position: 'absolute',
    top: 70,
    fontSize: 22,
    letterSpacing: '0.22em',
    textTransform: 'uppercase',
    color: theme.muted,
  } as const;
  return (
    <>
      <div style={{ ...style, left: 110 }}>{label}</div>
      <div
        style={{
          ...style,
          right: 110,
          fontFamily: display,
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'none',
          fontSize: 28,
          color: theme.foreground,
        }}
      >
        Slides
      </div>
    </>
  );
}

/** A launch headline: big chrome type with an optional line under it. */
export function Launch({
  label,
  title,
  accent,
  align = 'left',
  children,
}: {
  readonly label: string;
  readonly title: string;
  readonly accent?: string;
  readonly align?: 'left' | 'right';
  readonly children?: ReactNode;
}) {
  return (
    <>
      <Mast label={label} />
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          [align]: 110,
          width: 860,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          textAlign: align,
          alignItems: align === 'left' ? 'flex-start' : 'flex-end',
        }}
      >
        {/* Gradient-clipped text cannot hold transformed children, so the headline enters as one piece. */}
        <Enter effect="blur" distance={24}>
          <h1
            style={{
              fontFamily: display,
              fontWeight: 800,
              fontSize: 112,
              lineHeight: 0.98,
              letterSpacing: '-0.035em',
              margin: 0,
              textWrap: 'balance',
            }}
          >
            <span style={chrome}>{title}</span>
            {accent && (
              <>
                {' '}
                <span style={slick}>{accent}</span>
              </>
            )}
          </h1>
        </Enter>
        {children}
      </div>
    </>
  );
}

/** A supporting line on a step. */
export function Point({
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
          margin: '30px 0 0',
          fontSize: 38,
          lineHeight: 1.35,
          color: theme.muted,
          maxWidth: 760,
        }}
      >
        {children}
      </p>
    </Reveal>
  );
}
