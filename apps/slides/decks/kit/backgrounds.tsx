import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useTheme } from './context.ts';
import { HEIGHT, WIDTH } from './deck.ts';

const fill = { position: 'absolute', inset: 0, pointerEvents: 'none' } as const;

export function Aurora({
  colors,
  opacity = 0.55,
  blur = 120,
}: {
  readonly colors?: ReadonlyArray<string>;
  readonly opacity?: number;
  readonly blur?: number;
}) {
  const theme = useTheme();
  const still = useReducedMotion();
  const palette = colors ?? [theme.accent, theme.accent2, theme.accent];
  const spots = [
    { left: '8%', top: '12%', size: 900, x: [0, 220, -80], y: [0, 120, -60] },
    { left: '52%', top: '40%', size: 1000, x: [0, -260, 60], y: [0, -140, 80] },
    { left: '30%', top: '62%', size: 800, x: [0, 160, -200], y: [0, -80, 40] },
  ];
  return (
    <div style={{ ...fill, overflow: 'hidden', opacity }}>
      {spots.map((spot, index) => (
        <motion.div
          key={index}
          style={{
            position: 'absolute',
            left: spot.left,
            top: spot.top,
            width: spot.size,
            height: spot.size,
            marginLeft: -spot.size / 2,
            marginTop: -spot.size / 2,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${palette[index % palette.length]} 0%, transparent 65%)`,
            filter: `blur(${blur}px)`,
          }}
          animate={still ? {} : { x: spot.x, y: spot.y }}
          transition={{
            duration: 18 + index * 5,
            repeat: Infinity,
            repeatType: 'mirror',
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}

export function GridLines({
  size = 80,
  color = 'rgba(255,255,255,0.06)',
  fade = true,
  perspective = false,
}: {
  readonly size?: number;
  readonly color?: string;
  readonly fade?: boolean;
  readonly perspective?: boolean;
}) {
  const still = useReducedMotion();
  const lines = {
    backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
    backgroundSize: `${size}px ${size}px`,
  };
  const mask = fade
    ? 'radial-gradient(ellipse at center, black 30%, transparent 75%)'
    : undefined;
  if (!perspective)
    return (
      <div
        style={{ ...fill, ...lines, maskImage: mask, WebkitMaskImage: mask }}
      />
    );
  return (
    <div
      style={{
        ...fill,
        perspective: 900,
        overflow: 'hidden',
        maskImage: 'linear-gradient(to top, black 10%, transparent 70%)',
        WebkitMaskImage: 'linear-gradient(to top, black 10%, transparent 70%)',
      }}
    >
      <motion.div
        style={{
          position: 'absolute',
          left: '-50%',
          right: '-50%',
          top: '40%',
          height: '120%',
          transform: 'rotateX(68deg)',
          transformOrigin: '50% 0%',
          ...lines,
        }}
        animate={still ? {} : { backgroundPositionY: [0, size] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
      />
    </div>
  );
}

export function Noise({ opacity = 0.08 }: { readonly opacity?: number }) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;
  return (
    <div
      style={{
        ...fill,
        opacity,
        mixBlendMode: 'overlay',
        backgroundImage: `url("data:image/svg+xml;utf8,${svg}")`,
      }}
    />
  );
}

export function Glow({
  x = '50%',
  y = '50%',
  size = 1200,
  color,
  opacity = 0.35,
}: {
  readonly x?: string;
  readonly y?: string;
  readonly size?: number;
  readonly color?: string;
  readonly opacity?: number;
}) {
  const theme = useTheme();
  return (
    <div
      style={{
        ...fill,
        background: `radial-gradient(${size}px circle at ${x} ${y}, ${color ?? theme.accent}, transparent 60%)`,
        opacity,
      }}
    />
  );
}

export function Starfield({
  count = 420,
  speed = 0.6,
  color = '#ffffff',
}: {
  readonly count?: number;
  readonly speed?: number;
  readonly color?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const stars = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * WIDTH,
      y: (Math.random() - 0.5) * HEIGHT,
      z: Math.random() * WIDTH,
    }));
    let frame = 0;
    const draw = () => {
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = color;
      for (const star of stars) {
        if (!still) star.z -= speed * 6;
        if (star.z <= 1) {
          star.z = WIDTH;
          star.x = (Math.random() - 0.5) * WIDTH;
          star.y = (Math.random() - 0.5) * HEIGHT;
        }
        const scale = 600 / star.z;
        const sx = star.x * scale + WIDTH / 2;
        const sy = star.y * scale + HEIGHT / 2;
        const radius = Math.max(0.3, 2.2 * (1 - star.z / WIDTH));
        context.globalAlpha = Math.min(1, 1.4 - star.z / WIDTH);
        context.beginPath();
        context.arc(sx, sy, radius, 0, Math.PI * 2);
        context.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [count, speed, color, still]);
  return (
    <canvas
      ref={ref}
      width={WIDTH}
      height={HEIGHT}
      style={{ ...fill, width: '100%', height: '100%' }}
    />
  );
}
