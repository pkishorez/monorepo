import {
  Counter,
  Noise,
  Reveal,
  SplitText,
  ease,
  motion,
  slide,
} from '@slides/kit';
import { Folio, Footnote, ink, italic, mono, red, serif } from '../style.tsx';

const BARS = [
  { name: 'Daily standup', hours: 2.5 },
  { name: 'Quick syncs', hours: 2 },
  { name: 'Weekly team sync', hours: 2 },
  { name: 'Cross-team check-ins', hours: 1.5 },
  { name: 'Project status reviews', hours: 3 },
];

const MAX = 3;
const TRACK = 1020;

export default slide({
  title: 'Where the hours go',
  notes:
    'One bar per press. Standup, the quick syncs nobody planned, the weekly team sync, the check-ins with other teams. Last press: the biggest one is the project status review — three hours a week of people reading slides aloud. That is the one that could have been a document, and it is where we start.',
  steps: 5,
  transition: 'slide',
  render: ({ step }) => (
    <>
      <Noise opacity={0.12} />
      <Folio section="III. The breakdown" page={4} />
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
        <SplitText text="Where the eleven" effect="blur" />{' '}
        <span style={italic}>
          <SplitText text="go" effect="blur" delay={0.18} />
        </span>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 120,
          right: 120,
          top: 330,
          display: 'grid',
          gap: 18,
        }}
      >
        {BARS.map((bar, index) => {
          const shown = step >= index + 1;
          const last = index === BARS.length - 1;
          const color = last ? red : ink;
          const dim = step >= BARS.length && !last;
          return (
            <div
              key={bar.name}
              style={{
                display: 'grid',
                gridTemplateColumns: '460px 1fr',
                alignItems: 'center',
                height: 96,
              }}
            >
              <motion.span
                style={{ fontSize: 38, color: ink, letterSpacing: '-0.01em' }}
                initial={false}
                animate={{ opacity: shown ? (dim ? 0.45 : 1) : 0.18 }}
                transition={{ duration: 0.28 }}
              >
                {bar.name}
              </motion.span>
              <div
                style={{
                  position: 'relative',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 28,
                }}
              >
                <motion.div
                  style={{
                    height: 76,
                    background: color,
                    borderRadius: 4,
                    transformOrigin: '0% 50%',
                    width: (bar.hours / MAX) * TRACK,
                  }}
                  initial={false}
                  animate={{ scaleX: shown ? 1 : 0, opacity: dim ? 0.3 : 1 }}
                  transition={{ duration: 0.5, ease: ease.out }}
                />
                <motion.span
                  style={{
                    ...serif,
                    fontSize: 68,
                    color,
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 10,
                  }}
                  initial={false}
                  animate={{
                    opacity: shown ? (dim ? 0.45 : 1) : 0,
                    x: shown ? 0 : -(bar.hours / MAX) * TRACK,
                  }}
                  transition={{ duration: 0.5, ease: ease.out }}
                >
                  <Counter
                    at={index + 1}
                    to={bar.hours}
                    decimals={1}
                    duration={0.5}
                  />
                  <span style={{ ...italic, fontSize: 38 }}>h</span>
                </motion.span>
              </div>
            </div>
          );
        })}
      </div>

      <Reveal
        at={5}
        effect="left"
        delay={0.3}
        style={{ position: 'absolute', left: 580, top: 905 }}
      >
        <div style={{ ...italic, fontSize: 50, color: red, lineHeight: 1 }}>
          ↑ could have been a document.
        </div>
      </Reveal>
      <Footnote>Hours per person per week · Illustrative</Footnote>
      <Footnote style={{ left: 'auto', right: 120, ...mono, fontSize: 19 }}>
        Sum = 11.0 h
      </Footnote>
    </>
  ),
});
