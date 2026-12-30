import { motion } from 'motion/react';
import { forever, OUT } from './motion.ts';

const ANSWERS = [
  { y: 60, width: 44 },
  { y: 73, width: 58 },
  { y: 86, width: 34 },
] as const;

export function Terminal({
  isTyping,
  isStill,
}: {
  readonly isTyping: boolean;
  readonly isStill: boolean;
}) {
  return (
    <g stroke="none" className="fill-foreground">
      <path
        d="m164 45 5 4-5 4"
        fill="none"
        className="stroke-foreground/50"
        strokeLinecap="round"
      />
      {isTyping && !isStill ? <Typed /> : <Cursor isStill={isStill} />}
    </g>
  );
}

function Cursor({ isStill }: { readonly isStill: boolean }) {
  return (
    <motion.rect
      x="175"
      y="44"
      width="6"
      height="11"
      rx="1.5"
      animate={{ opacity: isStill ? 1 : [1, 1, 0, 0] }}
      transition={
        isStill
          ? {}
          : { ...forever(1.05, [0, 0.5, 0.52, 1]), ease: 'linear' as const }
      }
    />
  );
}

function Typed() {
  return (
    <>
      <motion.rect
        x="175"
        y="46"
        width="62"
        height="6"
        rx="3"
        style={{ originX: 0 }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.6, ease: OUT }}
      />
      {ANSWERS.map(({ y, width }, line) => (
        <motion.rect
          key={y}
          x="164"
          y={y}
          width={width}
          height="5"
          rx="2.5"
          className="fill-foreground/30"
          style={{ originX: 0 }}
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: [0, 0, 1, 1, 1], opacity: [0, 1, 1, 1, 0] }}
          transition={forever(2.4, [
            0,
            0.1 + line * 0.16,
            0.26 + line * 0.16,
            0.92,
            1,
          ])}
        />
      ))}
    </>
  );
}
