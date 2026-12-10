import {
  Enter,
  Eyebrow,
  Frame,
  Layer,
  Morph,
  Particles,
  Scene,
  SplitText,
  Starfield,
  Subtitle,
  slide,
  useTheme,
} from '@slides/kit';
import { Ring } from '../parts/chrome.tsx';

const galaxy = ['#ff7a45', '#7cf5ff'] as const;

function BigBrand() {
  const theme = useTheme();
  return (
    <Morph id="brand">
      <div
        style={{
          fontFamily: theme.display,
          fontSize: 230,
          fontWeight: 600,
          letterSpacing: '0.02em',
          lineHeight: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 107,
        }}
      >
        <Ring size={230} />
        <SplitText
          text="Orbit"
          by="char"
          effect="flip"
          gap={0.04}
          delay={0.12}
        />
      </div>
    </Morph>
  );
}

export default slide({
  title: 'Cover: Orbit',
  transition: 'zoom',
  notes:
    'Lights down. Let the galaxy turn for a beat before speaking. "This is Orbit, a pitch for Slides: a presentation app where you share one window, once, and your slides and your live apps flow through it." Press on when the title has landed.',
  render: () => (
    <>
      <Starfield count={360} speed={0.35} color="#cfe9ff" />
      <Layer style={{ opacity: 0.9 }}>
        <Scene camera={[0, 2.4, 6.4]} fov={50}>
          <Particles
            count={3200}
            radius={4.6}
            arms={4}
            spin={0.06}
            size={0.045}
            colors={galaxy}
          />
        </Scene>
      </Layer>
      <Layer
        style={{
          background:
            'radial-gradient(ellipse 55% 40% at 50% 52%, rgba(3,5,15,0.75), transparent 80%)',
        }}
      />
      <Frame align="center">
        <Enter effect="blur">
          <Eyebrow style={{ letterSpacing: '0.42em' }}>
            Slides · A pitch in nine stops
          </Eyebrow>
        </Enter>
        <BigBrand />
        <Enter effect="rise" delay={0.4}>
          <Subtitle
            size={46}
            style={{ margin: '56px auto 0', color: '#c4cbe6' }}
          >
            One window you share once.
            <br />
            Your slides and your live apps in one flow.
          </Subtitle>
        </Enter>
      </Frame>
    </>
  ),
});
