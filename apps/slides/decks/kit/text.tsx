import {
  type CSSProperties,
  type ElementType,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  type MotionStyle,
} from 'motion/react';
import { useSlide, useTheme } from './context.ts';
import { ease, timing } from './motion.tsx';

interface TextCommon {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly at?: number;
}

const useVisible = (at: number) => useSlide().step >= at;

export function SplitText({
  text,
  by = 'word',
  effect = 'rise',
  gap,
  delay = 0.04,
  at = 0,
  as = 'span',
  className,
  style,
}: TextCommon & {
  readonly text: string;
  readonly by?: 'word' | 'char' | 'line';
  readonly effect?: 'rise' | 'blur' | 'fade' | 'wave' | 'flip';
  readonly gap?: number;
  readonly delay?: number;
  readonly as?: ElementType;
}) {
  const visible = useVisible(at);
  const still = useReducedMotion() ?? false;
  const pieces =
    by === 'line'
      ? text.split('\n')
      : by === 'word'
        ? text.split(/(\s+)/)
        : Array.from(text);
  const step = gap ?? (by === 'char' ? 0.018 : by === 'word' ? 0.035 : 0.07);
  const hidden =
    effect === 'fade' || still
      ? { opacity: 0 }
      : effect === 'blur'
        ? { opacity: 0, filter: 'blur(10px)', y: 10 }
        : effect === 'flip'
          ? { opacity: 0, rotateX: -80, y: 16 }
          : effect === 'wave'
            ? { opacity: 0, y: '0.5em', rotate: 6 }
            : { opacity: 0, y: '0.4em' };
  const Tag = as;
  let counted = 0;
  return (
    <Tag
      className={className}
      style={{ ...style, perspective: effect === 'flip' ? 800 : undefined }}
      aria-label={text}
    >
      {pieces.map((piece, index) => {
        if (/^\s+$/.test(piece)) return <span key={index}>{piece}</span>;
        const order = counted++;
        return (
          <motion.span
            key={index}
            aria-hidden
            style={{
              display: by === 'line' ? 'block' : 'inline-block',
              whiteSpace: 'pre',
              transformOrigin: '50% 100%',
            }}
            initial={hidden}
            animate={
              visible
                ? {
                    opacity: 1,
                    y: 0,
                    rotate: 0,
                    rotateX: 0,
                    filter: 'blur(0px)',
                  }
                : hidden
            }
            transition={
              visible
                ? {
                    duration: timing.enter,
                    ease: ease.out,
                    delay: delay + order * step,
                  }
                : { duration: timing.hide, ease: ease.out }
            }
          >
            {piece}
          </motion.span>
        );
      })}
    </Tag>
  );
}

export function Typewriter({
  text,
  speed = 26,
  at = 0,
  cursor = true,
  className,
  style,
}: TextCommon & {
  readonly text: string;
  readonly speed?: number;
  readonly cursor?: boolean;
}) {
  const visible = useVisible(at);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!visible) {
      setShown(0);
      return;
    }
    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      setShown(count);
      if (count >= text.length) clearInterval(timer);
    }, speed);
    return () => clearInterval(timer);
  }, [visible, text, speed]);
  return (
    <span className={className} style={style} aria-label={text}>
      <span aria-hidden>{text.slice(0, shown)}</span>
      {cursor && (
        <motion.span
          aria-hidden
          style={{
            display: 'inline-block',
            width: '0.08em',
            height: '1em',
            background: 'currentColor',
            marginLeft: '0.06em',
            verticalAlign: '-0.12em',
          }}
          animate={{ opacity: [1, 0] }}
          transition={{
            duration: 0.6,
            repeat: Infinity,
            repeatType: 'reverse',
          }}
        />
      )}
    </span>
  );
}

export function Counter({
  to,
  from = 0,
  duration = 1.1,
  decimals = 0,
  prefix = '',
  suffix = '',
  at = 0,
  className,
  style,
}: TextCommon & {
  readonly to: number;
  readonly from?: number;
  readonly duration?: number;
  readonly decimals?: number;
  readonly prefix?: string;
  readonly suffix?: string;
}) {
  const visible = useVisible(at);
  const ref = useRef<HTMLSpanElement>(null);
  const format = (value: number) =>
    `${prefix}${value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
  useEffect(() => {
    const node = ref.current;
    if (node === null) return;
    if (!visible) {
      node.textContent = format(from);
      return;
    }
    const controls = animate(from, to, {
      duration,
      ease: ease.out,
      onUpdate: (value) => {
        node.textContent = format(value);
      },
    });
    return () => controls.stop();
  }, [visible, to, from, duration]);
  return (
    <span
      ref={ref}
      className={className}
      style={{ fontVariantNumeric: 'tabular-nums', ...style }}
    >
      {format(from)}
    </span>
  );
}

const GLYPHS = '!<>-_\\/[]{}—=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function Scramble({
  text,
  duration = 0.8,
  at = 0,
  className,
  style,
}: TextCommon & { readonly text: string; readonly duration?: number }) {
  const visible = useVisible(at);
  const [shown, setShown] = useState(visible ? '' : text.replace(/\S/g, ' '));
  const still = useReducedMotion();
  useEffect(() => {
    if (!visible) return;
    if (still) {
      setShown(text);
      return;
    }
    const started = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / (duration * 1000));
      const settled = Math.floor(progress * text.length);
      setShown(
        Array.from(text, (char, index) =>
          index < settled || char === ' '
            ? char
            : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
        ).join(''),
      );
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible, text, duration, still]);
  return (
    <span
      className={className}
      style={{ fontVariantLigatures: 'none', ...style }}
      aria-label={text}
    >
      <span aria-hidden>{shown}</span>
    </span>
  );
}

export function GradientText({
  children,
  from,
  via,
  to,
  speed = 6,
  className,
  style,
}: {
  readonly children: string;
  readonly from?: string;
  readonly via?: string;
  readonly to?: string;
  readonly speed?: number;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  const theme = useTheme();
  const stops = [
    from ?? theme.accent,
    via ?? theme.accent2,
    to ?? theme.accent,
  ];
  return (
    <motion.span
      className={className}
      style={
        {
          backgroundImage: `linear-gradient(90deg, ${stops.join(', ')}, ${stops[0]})`,
          backgroundSize: '200% 100%',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          ...style,
        } as MotionStyle
      }
      animate={{ backgroundPosition: ['0% 50%', '200% 50%'] }}
      transition={{ duration: speed, repeat: Infinity, ease: 'linear' }}
    >
      {children}
    </motion.span>
  );
}

export function Highlight({
  children,
  at = 0,
  color,
  opacity = 0.35,
  className,
  style,
}: TextCommon & {
  readonly children: ReactNode;
  readonly color?: string;
  readonly opacity?: number;
}) {
  const visible = useVisible(at);
  const theme = useTheme();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);
  return (
    <span
      ref={ref}
      className={className}
      style={{ position: 'relative', whiteSpace: 'nowrap', ...style }}
    >
      <motion.span
        aria-hidden
        style={{
          position: 'absolute',
          inset: '58% -0.08em 0.02em',
          background: color ?? theme.accent,
          opacity,
          transformOrigin: '0% 50%',
          borderRadius: '0.1em',
        }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: visible && inView ? 1 : 0 }}
        transition={{ duration: 0.45, ease: ease.out, delay: 0.12 }}
      />
      <span style={{ position: 'relative' }}>{children}</span>
    </span>
  );
}
