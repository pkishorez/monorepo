import { Noise, Reveal, SplitText, type Effect, slide } from '@slides/kit';
import { Folio, ink, italic, muted, red, serif } from '../style.tsx';

const RULES: ReadonlyArray<{ title: string; line: string; effect: Effect }> = [
  {
    title: 'Write it down.',
    line: 'Status lives in a doc, not a calendar invite.',
    effect: 'rise',
  },
  {
    title: 'Default to 25.',
    line: 'Every meeting starts at 25 minutes. Earn the rest.',
    effect: 'left',
  },
  {
    title: 'Decide, or cancel.',
    line: 'Nothing to decide? Then it is a newsletter.',
    effect: 'blur',
  },
  {
    title: 'Guard the mornings.',
    line: 'Four hours a day that nobody can book.',
    effect: 'zoom',
  },
];

export default slide({
  title: 'What to do instead',
  notes:
    'Four rules, one per press. One: write status down — a short written update every Monday replaces most of the status reviews. Two: twenty-five minutes is the default length, not sixty. Three: a meeting exists to decide something; with nothing to decide, it is a newsletter. Four: protect mornings for focused work.',
  steps: 4,
  transition: 'rise',
  render: () => (
    <>
      <Noise opacity={0.12} />
      <Folio section="V. Instead" page={7} />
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
        <SplitText text="Four rules" effect="rise" />{' '}
        <span style={italic}>
          <SplitText text="instead" effect="wave" by="char" delay={0.12} />
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 120,
          right: 120,
          top: 350,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          columnGap: 100,
          rowGap: 60,
        }}
      >
        {RULES.map((rule, index) => (
          <Reveal
            key={rule.title}
            at={index + 1}
            effect={rule.effect}
            style={{
              display: 'flex',
              gap: 36,
              borderTop: `2px solid ${ink}`,
              paddingTop: 28,
            }}
          >
            <span
              style={{
                ...italic,
                fontSize: 120,
                color: red,
                lineHeight: 0.85,
                width: 150,
                flex: 'none',
              }}
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <div>
              <div
                style={{ ...serif, fontSize: 60, color: ink, lineHeight: 1 }}
              >
                {rule.title}
              </div>
              <div
                style={{
                  fontSize: 34,
                  color: muted,
                  marginTop: 18,
                  lineHeight: 1.3,
                }}
              >
                {rule.line}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </>
  ),
});
