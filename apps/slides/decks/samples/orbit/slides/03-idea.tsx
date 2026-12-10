import { Frame, Morph, SplitText, Starfield, Title, slide } from '@slides/kit';
import { Brand, Mark, Scrim } from '../parts/chrome.tsx';
import { Planet } from '../parts/planet.tsx';

export default slide({
  title: 'The idea: one window, shared once',
  transition: 'rise',
  notes:
    '"So here is the idea." Let the planet turn. "Slides is one window. You share it once, at the start, and never touch the share picker again. Everything you show, slides and live apps, comes through that one window." Next slide the planet moves aside to show what is inside.',
  render: () => (
    <>
      <Starfield count={300} speed={0.18} color="#cfe9ff" />
      <Morph
        id="planet"
        style={{
          position: 'absolute',
          left: 440,
          top: -60,
          width: 1040,
          height: 1040,
        }}
      >
        <Planet />
      </Morph>
      <Scrim from="bottom" strength={0.92} />
      <Brand />
      <Mark />
      <Frame align="center" justify="end" style={{ paddingBottom: 100 }}>
        <Title size={120}>
          <SplitText text="One window." effect="rise" delay={0.12} />{' '}
          <SplitText
            text="Shared once."
            effect="rise"
            delay={0.28}
            style={{ color: '#7cf5ff' }}
          />
        </Title>
      </Frame>
    </>
  ),
});
