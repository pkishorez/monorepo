import {
  Enter,
  GradientText,
  Morph,
  Noise,
  SplitText,
  slide,
} from '@slides/kit';
import { Band, Folio, ink, italic, red, serif } from '../style.tsx';

export default slide({
  title: 'Cancel one meeting',
  notes:
    'Close with one ask, small enough to do today. "Seven hours back" rises to the top as the reason. Do not ask anyone to change the whole culture — ask them to cancel one status meeting this week and send a written update instead. Then stop talking; the band runs the four rules underneath.',
  transition: 'zoom',
  render: () => (
    <>
      <Noise opacity={0.12} />
      <Folio section="Coda" page={10} />
      <div style={{ position: 'absolute', left: 120, top: 165 }}>
        <Morph id="back" style={{ display: 'inline-block' }}>
          <span
            style={{
              ...italic,
              fontSize: 64,
              color: red,
              display: 'inline-block',
              paddingRight: 8,
            }}
          >
            Seven hours back.
          </span>
        </Morph>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 270,
          ...serif,
          fontSize: 230,
          fontWeight: 340,
          color: ink,
          lineHeight: 0.92,
        }}
      >
        <div>
          <SplitText text="Cancel one" effect="rise" by="word" delay={0.08} />
        </div>
        <div>
          <SplitText text="meeting" effect="rise" by="word" delay={0.16} />{' '}
          <Enter effect="blur" delay={0.32} style={{ display: 'inline-block' }}>
            <span
              style={{
                ...italic,
                fontSize: 230,
                display: 'inline-block',
                paddingRight: 24,
              }}
            >
              <GradientText from={red} via="#ff8a3d" to={red} speed={5}>
                this week.
              </GradientText>
            </span>
          </Enter>
        </div>
      </div>
      <Band
        top={850}
        tilt={2}
        duration={46}
        background={red}
        star={ink}
        words={[
          'Write it down',
          'Default to 25',
          'Decide, or cancel',
          'Guard the mornings',
        ]}
      />
    </>
  ),
});
