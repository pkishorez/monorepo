import type { CSSProperties, ReactNode } from 'react';
import { useTheme } from './context.ts';

interface Box {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly children?: ReactNode;
}

export function Frame({
  padding = 120,
  align = 'start',
  justify = 'center',
  className,
  style,
  children,
}: Box & {
  readonly padding?: number;
  readonly align?: 'start' | 'center' | 'end';
  readonly justify?: 'start' | 'center' | 'end' | 'between';
}) {
  return (
    <div
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        padding,
        display: 'flex',
        flexDirection: 'column',
        alignItems:
          align === 'start'
            ? 'flex-start'
            : align === 'end'
              ? 'flex-end'
              : 'center',
        justifyContent:
          justify === 'between'
            ? 'space-between'
            : justify === 'start'
              ? 'flex-start'
              : justify === 'end'
                ? 'flex-end'
                : 'center',
        textAlign: align === 'center' ? 'center' : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Layer({ className, style, children }: Box) {
  return (
    <div
      className={className}
      style={{ position: 'absolute', inset: 0, ...style }}
    >
      {children}
    </div>
  );
}

export function Columns({
  gap = 80,
  ratio = [1, 1],
  className,
  style,
  children,
}: Box & { readonly gap?: number; readonly ratio?: ReadonlyArray<number> }) {
  return (
    <div
      className={className}
      style={{
        display: 'grid',
        gridTemplateColumns: ratio.map((part) => `${part}fr`).join(' '),
        gap,
        width: '100%',
        alignItems: 'center',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ className, style, children }: Box) {
  const theme = useTheme();
  return (
    <div
      className={className}
      style={{
        fontFamily: theme.mono,
        fontSize: 26,
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        color: theme.accent,
        marginBottom: 28,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Title({
  size = 132,
  className,
  style,
  children,
}: Box & { readonly size?: number }) {
  const theme = useTheme();
  return (
    <h1
      className={className}
      style={{
        fontFamily: theme.display,
        fontSize: size,
        lineHeight: 0.98,
        letterSpacing: '-0.035em',
        fontWeight: 650,
        margin: 0,
        textWrap: 'balance',
        ...style,
      }}
    >
      {children}
    </h1>
  );
}

export function Subtitle({
  size = 44,
  className,
  style,
  children,
}: Box & { readonly size?: number }) {
  const theme = useTheme();
  return (
    <p
      className={className}
      style={{
        fontSize: size,
        lineHeight: 1.3,
        color: theme.muted,
        margin: '36px 0 0',
        maxWidth: 1300,
        textWrap: 'pretty',
        ...style,
      }}
    >
      {children}
    </p>
  );
}

export function Card({ className, style, children }: Box) {
  return (
    <div
      className={className}
      style={{
        borderRadius: 32,
        padding: 48,
        background: 'rgba(255,255,255,0.045)',
        boxShadow:
          'inset 0 0 0 1px rgba(255,255,255,0.09), 0 30px 80px -30px rgba(0,0,0,0.6)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
