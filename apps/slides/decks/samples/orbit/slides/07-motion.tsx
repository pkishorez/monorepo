import {
  Blob,
  Eyebrow,
  Frame,
  Layer,
  Lights,
  Reveal,
  Scene,
  Title,
  slide,
  useTheme,
} from '@slides/kit';
import { Brand, Mark } from '../parts/chrome.tsx';

const kinds = [
  { name: 'Steps', line: 'Reveal in the order you speak.', x: 120, y: 700 },
  {
    name: 'Morph',
    line: 'Carry an idea from slide to slide.',
    x: 1330,
    y: 300,
  },
  { name: 'Loops', line: 'Keep what is alive, alive.', x: 1330, y: 700 },
];

function Kind({ index }: { readonly index: number }) {
  const theme = useTheme();
  const kind = kinds[index]!;
  return (
    <Reveal
      at={index + 1}
      effect="blur"
      style={{ position: 'absolute', left: kind.x, top: kind.y, width: 520 }}
    >
      <div
        style={{
          fontFamily: theme.mono,
          fontSize: 22,
          letterSpacing: '0.2em',
          color: theme.accent2,
        }}
      >
        0{index + 1}
      </div>
      <div
        style={{
          fontFamily: theme.display,
          fontSize: 60,
          fontWeight: 600,
          marginTop: 8,
        }}
      >
        {kind.name}
      </div>
      <div
        style={{
          fontSize: 36,
          color: theme.muted,
          marginTop: 10,
          lineHeight: 1.3,
        }}
      >
        {kind.line}
      </div>
    </Reveal>
  );
}

export default slide({
  title: 'Motion that explains',
  steps: 3,
  transition: 'zoom',
  notes:
    'Motion in Slides comes in three kinds, and each has a job. Step 1, Steps: reveal points in the order you say them. Step 2, Morph: carry one thing across slides, like the planet earlier. Step 3, Loops: idle motion, like this blob breathing, for what is alive. Nothing moves just to move.',
  render: () => (
    <>
      <Layer>
        <Scene camera={[0, 0, 6.5]}>
          <Lights intensity={1.2} />
          <Blob radius={1.15} wobble={0.28} speed={0.7} color="#7cf5ff" />
        </Scene>
      </Layer>
      <Brand />
      <Mark />
      <Frame justify="start" style={{ paddingTop: 190 }}>
        <Eyebrow>Motion</Eyebrow>
        <Title size={92} style={{ maxWidth: 820 }}>
          Motion that explains.
        </Title>
      </Frame>
      <Kind index={0} />
      <Kind index={1} />
      <Kind index={2} />
    </>
  ),
});
