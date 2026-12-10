import { Noise, SplitText, ease, motion, slide } from '@slides/kit';
import {
  Folio,
  ink,
  italic,
  mono,
  muted,
  red,
  rule,
  serif,
} from '../style.tsx';

const DAYS = [
  {
    day: 'Mon',
    what: 'Written update',
    detail: '10 min to write · 3 to read',
    meeting: false,
  },
  {
    day: 'Tue',
    what: 'Focus block',
    detail: '9:00 – 13:00, no invites',
    meeting: false,
  },
  {
    day: 'Wed',
    what: 'Decision meeting',
    detail: '25 min · one question',
    meeting: true,
  },
  {
    day: 'Thu',
    what: 'Focus block',
    detail: '9:00 – 13:00, no invites',
    meeting: false,
  },
  {
    day: 'Fri',
    what: 'Demo',
    detail: '25 min · show, don’t tell',
    meeting: true,
  },
];

const LEFT = 120;
const WIDTH = 1680;
const LINE_Y = 640;
const DOT = 46;
const SPAN = (WIDTH - DOT) / (DAYS.length - 1);

export default slide({
  title: 'A better week',
  notes:
    'Here is the same week rebuilt, one day per press. Monday: a written update replaces the status review. Tuesday and Thursday mornings are focus blocks nobody can book. Wednesday: one decision meeting, twenty-five minutes, one question. Friday: a short demo — show the work instead of describing it. Two red dots: that is all the meeting time left.',
  steps: 5,
  transition: 'slide',
  render: ({ step }) => (
    <>
      <Noise opacity={0.12} />
      <Folio section="VI. The new week" page={8} />
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 160,
          ...serif,
          fontSize: 96,
          color: ink,
        }}
      >
        <SplitText text="A week, rebuilt" effect="flip" by="char" gap={0.02} />
      </div>

      <div
        style={{
          position: 'absolute',
          left: LEFT,
          width: WIDTH,
          top: LINE_Y,
          height: 2,
          background: rule,
        }}
      />
      <motion.div
        style={{
          position: 'absolute',
          left: LEFT + DOT / 2,
          width: WIDTH - DOT,
          top: LINE_Y - 2,
          height: 6,
          background: ink,
          transformOrigin: '0% 50%',
        }}
        initial={false}
        animate={{
          scaleX:
            Math.max(0, Math.min(step, DAYS.length) - 1) / (DAYS.length - 1),
        }}
        transition={{ duration: 0.45, ease: ease.out }}
      />

      {DAYS.map((item, index) => {
        const shown = step >= index + 1;
        const x = LEFT + index * SPAN;
        const above = index % 2 === 0;
        const last = index === DAYS.length - 1;
        const color = item.meeting ? red : ink;
        return (
          <div key={item.day}>
            <motion.div
              style={{
                position: 'absolute',
                left: x,
                top: LINE_Y - 22,
                width: 46,
                height: 46,
                borderRadius: '50%',
                background: item.meeting ? red : '#f1ece2',
                boxShadow: `inset 0 0 0 6px ${color}`,
              }}
              initial={false}
              animate={{ scale: shown ? 1 : 0 }}
              transition={{
                type: 'spring',
                visualDuration: 0.36,
                bounce: 0.4,
                delay: shown ? 0.15 : 0,
              }}
            />
            <motion.div
              style={{
                position: 'absolute',
                left: x + DOT / 2 - 1,
                top: above ? LINE_Y - 70 : LINE_Y + 30,
                width: 2,
                height: 40,
                background: rule,
              }}
              initial={false}
              animate={{ opacity: shown ? 1 : 0 }}
            />
            <motion.div
              style={{
                position: 'absolute',
                ...(last
                  ? { right: 1920 - x - DOT, textAlign: 'right' as const }
                  : { left: x }),
                width: 700,
                ...(above
                  ? { bottom: 1080 - LINE_Y + 90 }
                  : { top: LINE_Y + 90 }),
              }}
              initial={false}
              animate={{
                opacity: shown ? 1 : 0,
                y: shown ? 0 : above ? 30 : -30,
                filter: shown ? 'blur(0px)' : 'blur(10px)',
              }}
              transition={{
                duration: 0.36,
                ease: ease.out,
                delay: shown ? 0.1 : 0,
              }}
            >
              <div style={{ ...mono, fontSize: 20, color: muted }}>
                {item.day}
              </div>
              <div
                style={{
                  ...(item.meeting ? italic : serif),
                  fontSize: 58,
                  color,
                  lineHeight: 1,
                  marginTop: 12,
                }}
              >
                {item.what}
              </div>
              <div style={{ fontSize: 28, color: muted, marginTop: 14 }}>
                {item.detail}
              </div>
            </motion.div>
          </div>
        );
      })}
    </>
  ),
});
