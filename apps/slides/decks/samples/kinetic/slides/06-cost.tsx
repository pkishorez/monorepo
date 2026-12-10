import {
  Counter,
  Highlight,
  Noise,
  Reveal,
  Scramble,
  SplitText,
  slide,
} from '@slides/kit';
import { Folio, ink, italic, mono, muted, red, serif } from '../style.tsx';

export default slide({
  title: 'What a team pays',
  notes:
    'Scale it up. Eight people, eleven hours each, forty-six working weeks: just over four thousand hours a year. Press: that is two point two full-time people whose whole job, in effect, is to say "on track". Press: the working, for anyone who wants to check it.',
  steps: 2,
  transition: 'zoom',
  render: () => (
    <>
      <Noise opacity={0.12} />
      <Folio section="IV. The team" page={6} />
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 175,
          ...mono,
          fontSize: 26,
          color: red,
        }}
      >
        <Scramble text="A team of eight, for one year" duration={0.7} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 100,
          top: 220,
          display: 'flex',
          alignItems: 'baseline',
          gap: 36,
        }}
      >
        <Counter
          to={4048}
          duration={1.3}
          style={{
            ...serif,
            fontSize: 400,
            fontWeight: 300,
            letterSpacing: '-0.06em',
            color: ink,
            lineHeight: 1,
          }}
        />
        <span style={{ ...italic, fontSize: 130, color: ink }}>hours</span>
      </div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 700 }}>
        <Reveal
          at={1}
          effect="rise"
          style={{
            fontSize: 64,
            color: ink,
            letterSpacing: '-0.015em',
            lineHeight: 1.2,
          }}
        >
          That is{' '}
          <Highlight at={1} color={red}>
            2.2 full-time people
          </Highlight>{' '}
          just saying{' '}
          <span style={{ ...italic, fontSize: 72 }}>“on track.”</span>
        </Reveal>
        <div style={{ marginTop: 56, ...mono, fontSize: 22, color: muted }}>
          <SplitText
            at={2}
            by="word"
            effect="fade"
            gap={0.03}
            text="8 people × 11 h × 46 weeks = 4,048 h  ÷  1,840 h per full-time year  =  2.2"
          />
        </div>
      </div>
    </>
  ),
});
