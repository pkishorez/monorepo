import {
  Code,
  Eyebrow,
  Frame,
  Knot,
  Layer,
  Lights,
  Scene,
  Title,
  slide,
} from '@slides/kit';
import { Brand, Mark } from '../parts/chrome.tsx';

const source = `
import { Morph, Reveal, Title, slide } from '@slides/kit';

export default slide({
  title: 'Launch',
  steps: 2,
  render: () => (
    <>
      <Morph id="planet"><Planet /></Morph>
      <Title>Lift-off</Title>
      <Reveal at={1}>Stage goes live</Reveal>
      <Reveal at={2}>The room follows</Reveal>
    </>
  ),
});
`;

export default slide({
  title: 'A slide is a TSX file',
  steps: 2,
  transition: 'slide',
  notes:
    'Every slide is a small React file. Save it and the open deck reloads. Step 1 lights up the Morph line: that is how the planet just travelled between slides. Step 2 lights up the Reveals: each press shows the next one. Anything a browser can draw, including three.js like this knot, can go on a slide.',
  render: () => (
    <>
      <Layer style={{ left: 1100, opacity: 0.9 }}>
        <Scene camera={[0, 0, 7]}>
          <Lights intensity={1.1} />
          <Knot scale={1.05} speed={0.3} color="#9fb4ff" />
        </Scene>
      </Layer>
      <Brand />
      <Mark />
      <Frame style={{ paddingTop: 160, paddingBottom: 60 }}>
        <Eyebrow>Under the hood</Eyebrow>
        <Title size={84}>A slide is a TSX file.</Title>
        <Code
          code={source}
          lang="tsx"
          size={25}
          highlight={[[], [8], [10, 11]]}
          style={{ marginTop: 44, width: 980, background: 'rgba(6,9,26,0.88)' }}
        />
      </Frame>
    </>
  ),
});
