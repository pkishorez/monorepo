import {
  Highlight,
  Morph,
  Noise,
  Reveal,
  ease,
  motion,
  slide,
} from '@slides/kit';
import {
  Folio,
  ink,
  italic,
  mono,
  muted,
  paper,
  red,
  rule,
  serif,
} from '../style.tsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];

// Which hour of which day is a status meeting, and which is lost to switching back in.
const MEETINGS = [
  '0-0',
  '0-2',
  '0-6',
  '1-0',
  '1-4',
  '2-0',
  '2-3',
  '2-5',
  '3-0',
  '3-6',
  '4-0',
];
const SWITCHING = ['0-1', '0-3', '1-5', '2-4', '3-1', '4-1'];

const kindOf = (key: string) =>
  MEETINGS.includes(key)
    ? 'meeting'
    : SWITCHING.includes(key)
      ? 'switching'
      : 'work';

const hatch = `repeating-linear-gradient(-45deg, ${ink} 0 3px, transparent 3px 13px)`;

function Cell({
  day,
  hour,
  step,
}: {
  readonly day: number;
  readonly hour: number;
  readonly step: number;
}) {
  const key = `${day}-${hour}`;
  const kind = kindOf(key);
  const order = day * 8 + hour;
  const lit =
    (kind === 'meeting' && step >= 1) ||
    (kind === 'switching' && step >= 2) ||
    (kind === 'work' && step >= 3);
  const fill = kind === 'meeting' ? red : kind === 'work' ? ink : paper;
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 6,
        boxShadow: `inset 0 0 0 2px ${rule}`,
        overflow: 'hidden',
      }}
    >
      <motion.div
        style={{
          position: 'absolute',
          inset: 0,
          background: fill,
          backgroundImage: kind === 'switching' ? hatch : undefined,
          transformOrigin: '0% 50%',
        }}
        initial={false}
        animate={{
          scaleX: lit ? 1 : 0,
          opacity: lit ? (kind === 'work' ? 0.88 : 1) : 0,
        }}
        transition={{
          duration: 0.32,
          ease: ease.out,
          delay: lit ? 0.02 + order * 0.008 : 0,
        }}
      />
    </div>
  );
}

function Legend({
  at,
  swatch,
  number,
  label,
}: {
  readonly at: number;
  readonly swatch: string;
  readonly number: string;
  readonly label: string;
}) {
  return (
    <Reveal
      at={at}
      effect="left"
      style={{ display: 'flex', alignItems: 'center', gap: 26 }}
    >
      <span
        style={{
          width: 44,
          height: 44,
          borderRadius: 6,
          background: swatch,
          flex: 'none',
        }}
      />
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
        <span style={{ ...serif, fontSize: 92, color: ink }}>{number}</span>
        <span style={{ ...italic, fontSize: 46, color: ink }}>hours</span>
      </span>
      <span
        style={{
          ...mono,
          fontSize: 19,
          color: muted,
          maxWidth: 150,
          lineHeight: 1.4,
        }}
      >
        {label}
      </span>
    </Reveal>
  );
}

export default slide({
  title: 'The forty-hour week',
  notes:
    "Here is one person's week, an hour to a square. Press: the eleven meeting hours land — notice they are spread over every day. Press: the hatched hours are switching back in after each one; research on interruptions puts the cost at twenty minutes or more each time. Press: what is left is twenty-three hours, but look at the shape — chopped into one- and two-hour pieces, too small for hard work.",
  steps: 3,
  transition: 'slide',
  render: ({ step }) => (
    <>
      <Noise opacity={0.12} />
      <Folio section="II. The week" page={3} />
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
        Your forty-hour <span style={italic}>week</span>
      </div>

      <div style={{ position: 'absolute', left: 120, top: 320 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '90px repeat(8, 124px)',
            columnGap: 10,
            rowGap: 10,
          }}
        >
          <span />
          {HOURS.map((hour) => (
            <span
              key={hour}
              style={{
                ...mono,
                fontSize: 18,
                color: muted,
                letterSpacing: '0.06em',
              }}
            >
              {hour}:00
            </span>
          ))}
          {DAYS.map((name, day) => (
            <div key={name} style={{ display: 'contents' }}>
              <span
                style={{
                  ...italic,
                  fontSize: 40,
                  color: ink,
                  alignSelf: 'center',
                }}
              >
                {name}
              </span>
              {HOURS.map((_, hour) => (
                <div key={hour} style={{ height: 88, display: 'grid' }}>
                  <Cell day={day} hour={hour} step={step} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 1360,
          top: 330,
          display: 'grid',
          gap: 44,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 26,
            opacity: step >= 1 ? 1 : 0.35,
            transition: 'opacity 400ms',
          }}
        >
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 6,
              background: red,
              flex: 'none',
            }}
          />
          <Morph
            id="hours"
            style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}
          >
            <span style={{ ...serif, fontSize: 92, color: ink }}>11</span>
            <span style={{ ...italic, fontSize: 46, color: ink }}>hours</span>
          </Morph>
          <span
            style={{
              ...mono,
              fontSize: 19,
              color: muted,
              maxWidth: 150,
              lineHeight: 1.4,
            }}
          >
            status meetings
          </span>
        </div>
        <Legend at={2} swatch={hatch} number="6" label="switching back in" />
        <Legend at={3} swatch={ink} number="23" label="left for the work" />
      </div>

      <Reveal
        at={3}
        effect="rise"
        delay={0.25}
        style={{
          position: 'absolute',
          left: 120,
          top: 900,
          fontSize: 48,
          color: ink,
          letterSpacing: '-0.01em',
        }}
      >
        Twenty-three hours left — in pieces{' '}
        <Highlight at={3} color={red}>
          too small to think in.
        </Highlight>
      </Reveal>
    </>
  ),
});
