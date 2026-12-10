import {
  Counter,
  Morph,
  Noise,
  Reveal,
  Scramble,
  Typewriter,
  ease,
  motion,
  slide,
} from '@slides/kit';
import {
  Folio,
  Footnote,
  ink,
  italic,
  mono,
  muted,
  red,
  rule,
  serif,
} from '../style.tsx';

export default slide({
  title: 'The weekly bill',
  notes:
    'The red word slides in from the cover. "Here is the bill." Let the counter land on eleven before you speak again. Press: the typewriter — these are not decision meetings, they exist only to report status. Press: the ring fills to 27.5 percent of a forty-hour week — a whole day and three hours, every week.',
  steps: 2,
  transition: 'rise',
  render: ({ step }) => (
    <>
      <Noise opacity={0.12} />
      <Folio section="I. The bill" page={2} />
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 170,
          display: 'flex',
          alignItems: 'baseline',
          gap: 32,
        }}
      >
        <span style={{ ...serif, fontSize: 104, color: ink }}>Your weekly</span>
        <Morph id="tax" style={{ display: 'inline-block' }}>
          <span
            style={{
              ...italic,
              fontSize: 104,
              color: red,
              display: 'inline-block',
              paddingRight: 8,
            }}
          >
            tax.
          </span>
        </Morph>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 100,
          top: 300,
          display: 'flex',
          alignItems: 'baseline',
          gap: 40,
        }}
      >
        <Morph
          id="hours"
          style={{ display: 'flex', alignItems: 'baseline', gap: 28 }}
        >
          <Counter
            to={11}
            duration={1.1}
            style={{
              ...serif,
              fontSize: 560,
              fontWeight: 300,
              color: ink,
              letterSpacing: '-0.06em',
              lineHeight: 0.8,
            }}
          />
          <span style={{ ...italic, fontSize: 150, color: ink }}>hours</span>
        </Morph>
      </div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 790 }}>
        <div
          style={{
            fontSize: 50,
            lineHeight: 1.2,
            color: ink,
            minHeight: 62,
            letterSpacing: '-0.01em',
          }}
        >
          <Typewriter
            at={1}
            speed={22}
            text="spent in meetings whose only job is to report status."
          />
        </div>
        <Reveal at={2} effect="left" style={{ marginTop: 34 }}>
          <span style={{ ...mono, fontSize: 30, color: red }}>
            <Scramble at={2} text="= one day and three hours, every week" />
          </span>
        </Reveal>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 1190,
          top: 250,
          width: 520,
          height: 520,
        }}
      >
        <svg
          width={520}
          height={520}
          viewBox="0 0 520 520"
          style={{
            position: 'absolute',
            inset: 0,
            transform: 'rotate(-90deg)',
          }}
        >
          <circle
            cx={260}
            cy={260}
            r={230}
            fill="none"
            stroke={rule}
            strokeWidth={2}
          />
          <motion.circle
            cx={260}
            cy={260}
            r={230}
            fill="none"
            stroke={red}
            strokeWidth={44}
            initial={false}
            animate={{ pathLength: step >= 2 ? 0.275 : 0 }}
            transition={{ duration: 0.9, ease: ease.out }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeContent: 'center',
            textAlign: 'center',
          }}
        >
          <Counter
            at={2}
            to={27.5}
            decimals={1}
            suffix="%"
            duration={0.9}
            style={{ ...serif, fontSize: 150, color: ink }}
          />
          <span style={{ ...mono, color: muted, marginTop: 18 }}>
            of a 40-hour week
          </span>
        </div>
      </div>
      <Footnote style={{ left: 'auto', right: 120, color: muted }}>
        Per person · Illustrative
      </Footnote>
    </>
  ),
});
