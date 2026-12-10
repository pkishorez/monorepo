import { Enter, Morph, Noise, SplitText, slide } from '@slides/kit';
import { Band, Folio, ink, italic, muted, red, serif } from '../style.tsx';

export default slide({
  title: 'Meetings are a tax',
  notes:
    'Open on the claim, not the data. "Every team I know pays a tax it never voted for: the status meeting." Let the band run for a beat — those are the meetings we are talking about. The figures in this deck are illustrative, for a team of eight.',
  transition: 'fade',
  render: () => (
    <>
      <Noise opacity={0.12} />
      <Folio section="An essay in eleven hours" page={1} />
      <div style={{ position: 'absolute', left: 120, top: 170, color: ink }}>
        <div style={{ ...serif, fontSize: 330, fontWeight: 340 }}>
          <SplitText text="Meetings" by="char" effect="flip" gap={0.025} />
        </div>
        <div
          style={{
            ...serif,
            fontSize: 330,
            fontWeight: 340,
            display: 'flex',
            alignItems: 'baseline',
            gap: 60,
          }}
        >
          <SplitText text="are a" effect="rise" delay={0.2} />
          <Morph id="tax" style={{ display: 'inline-block' }}>
            <span
              style={{
                ...italic,
                fontSize: 330,
                color: red,
                display: 'inline-block',
                paddingRight: 20,
              }}
            >
              <SplitText
                text="tax."
                by="char"
                effect="wave"
                delay={0.3}
                gap={0.035}
              />
            </span>
          </Morph>
        </div>
      </div>
      <Enter
        delay={0.5}
        effect="fade"
        style={{ position: 'absolute', right: 120, top: 560, width: 520 }}
      >
        <p
          style={{
            fontSize: 34,
            lineHeight: 1.35,
            color: muted,
            margin: 0,
            textWrap: 'pretty',
          }}
        >
          How the status meeting quietly takes a quarter of the week — and what
          to do instead.
        </p>
      </Enter>
      <Band
        top={850}
        words={[
          'Standup',
          'Weekly sync',
          'Status review',
          'Quick check-in',
          'Touch base',
          'Alignment',
          'Pre-meeting',
        ]}
      />
    </>
  ),
});
