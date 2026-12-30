import { motion, PresenceContext } from 'motion/react';
import { useReduceMotion } from '@kestack/web-platform/ui/foundations';
import { AppsShown } from './apps-shown.tsx';
import { forever, LANDS, LOOP_S, OUT } from './motion.ts';
import type { Phase } from './phase.ts';
import { Terminal } from './terminal.tsx';

const WAY = 'M87 140 C 118 140, 108 116, 136 116';

const LEAVES_PHONE = 7;

const REACHES_COMPUTER = -64;

const SIGNALS = {
  idle: {
    offset: [LEAVES_PHONE, LEAVES_PHONE, REACHES_COMPUTER, REACHES_COMPUTER],
    transition: forever(LOOP_S, [0, 0.03, 0.2, 1]),
  },
  waiting: {
    offset: [LEAVES_PHONE, REACHES_COMPUTER],
    transition: forever(0.95),
  },
  landed: {
    offset: [REACHES_COMPUTER, LEAVES_PHONE],
    transition: { duration: 0.5, delay: 0.25, ease: 'easeInOut' as const },
  },
} as const;

const ON_COMPUTER = [
  [172, 45],
  [200, 45],
  [228, 45],
  [172, 72],
  [200, 72],
] as const;

const ON_PHONE = [
  [40, 86],
  [60, 86],
  [40, 106],
  [60, 106],
] as const;

interface Drawn {
  readonly phase: Phase;
  readonly isStill: boolean;
}

export function LinePicture({ phase }: { readonly phase: Phase }) {
  const isStill = useReduceMotion();
  const drawn = { phase, isStill };
  return (
    <PresenceContext value={null}>
      <svg
        viewBox="0 0 300 190"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        className="h-auto w-full max-w-75 overflow-visible"
      >
        <Computer {...drawn} />
        <Line {...drawn} />
        <Phone {...drawn} />
        {phase === 'landed' && <Arrived isStill={isStill} />}
      </svg>
    </PresenceContext>
  );
}

function Computer({ phase, isStill }: Drawn) {
  const isHere = phase === 'landed';
  const isAsleep = phase === 'idle' && !isStill;
  return (
    <motion.g
      initial={false}
      animate={{ y: isHere && !isStill ? [0, -7, 0] : 0 }}
      transition={{ duration: 0.5, times: [0, 0.35, 1], ease: OUT }}
    >
      <motion.g
        key={isAsleep ? 'asleep' : 'awake'}
        style={{ originY: 1 }}
        initial={isStill ? false : { scaleY: isAsleep ? 0.05 : 0.6 }}
        animate={{
          scaleY: isAsleep ? [0.05, 0.05, 1.03, 1, 1, 0.05, 0.05] : 1,
        }}
        transition={
          isAsleep
            ? forever(LOOP_S, [0, 0.17, 0.27, 0.31, 0.86, 0.95, 1])
            : LANDS
        }
      >
        <rect
          x="150"
          y="26"
          width="120"
          height="84"
          rx="9"
          className="fill-card"
        />
        <motion.g
          key={phase}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          {isHere ? (
            <AppsShown
              at={ON_COMPUTER}
              size={20}
              isStill={isStill}
              delay={0.08}
            />
          ) : (
            <Terminal isTyping={phase === 'waiting'} isStill={isStill} />
          )}
        </motion.g>
      </motion.g>
      <path
        d="M137 112h146l-5 7a4 4 0 0 1-3 1.5H145a4 4 0 0 1-3-1.5z"
        className="fill-card"
      />
    </motion.g>
  );
}

function Line({ phase, isStill }: Drawn) {
  const isHere = phase === 'landed';
  const { offset, transition } = SIGNALS[phase];
  return (
    <>
      <path
        d={WAY}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={isHere ? undefined : '1 7'}
        className={isHere ? 'stroke-success' : 'text-muted-foreground'}
      />
      {!isStill && (
        <motion.path
          key={phase}
          d={WAY}
          strokeDasharray="7 200"
          strokeLinecap="round"
          strokeWidth="3.5"
          className={isHere ? 'stroke-success' : 'stroke-foreground'}
          initial={{ strokeDashoffset: offset[0] }}
          animate={{ strokeDashoffset: [...offset] }}
          transition={transition}
        />
      )}
    </>
  );
}

function Phone({ phase, isStill }: Drawn) {
  return (
    <>
      <rect
        x="29"
        y="62"
        width="58"
        height="112"
        rx="13"
        className="fill-card"
      />
      <path d="M51 71h14" strokeLinecap="round" />
      {phase === 'landed' ? (
        <AppsShown at={ON_PHONE} size={16} isStill={isStill} delay={0.62} />
      ) : (
        <motion.circle
          key={phase}
          cx="58"
          cy="118"
          r="4.5"
          stroke="none"
          className="fill-foreground"
          animate={{
            scale: isStill
              ? 1
              : phase === 'idle'
                ? [1, 1.7, 1, 1]
                : [1, 1.5, 1],
          }}
          transition={
            phase === 'idle'
              ? forever(LOOP_S, [0, 0.04, 0.12, 1])
              : forever(0.95)
          }
        />
      )}
    </>
  );
}

function Arrived({ isStill }: Pick<Drawn, 'isStill'>) {
  return (
    <motion.g
      initial={isStill ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...LANDS, delay: 0.3 }}
    >
      <circle cx="270" cy="26" r="12" className="fill-success" stroke="none" />
      <path
        d="m265 26 3.5 3.5 6.5-7"
        className="stroke-background"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </motion.g>
  );
}
