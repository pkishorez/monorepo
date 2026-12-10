import {
  Enter,
  Frame,
  GradientText,
  Layer,
  Particles,
  Scene,
  Starfield,
  Subtitle,
  Title,
  slide,
} from '@slides/kit';
import { Brand } from '../parts/chrome.tsx';

const galaxy = ['#ffd2b8', '#ff7a45'] as const;

export default slide({
  title: 'Close: stay in orbit',
  transition: 'zoom',
  notes:
    'Welcome back from the demo. Land it in one line: "Share once. Stay in orbit." Then the ask: try Slides for your next talk, write a deck with an agent, and never open the share picker mid-talk again. Leave this up during questions.',
  render: () => (
    <>
      <Starfield count={420} speed={0.9} color="#d8ecff" />
      <Layer>
        <Scene camera={[0, 1.2, 5.2]} fov={55}>
          <Particles
            count={3600}
            radius={5.4}
            arms={5}
            spin={0.1}
            size={0.042}
            colors={galaxy}
          />
        </Scene>
      </Layer>
      <Layer
        style={{
          background:
            'radial-gradient(ellipse 50% 38% at 50% 50%, rgba(3,5,15,0.8), transparent 85%)',
        }}
      />
      <Brand />
      <Frame align="center">
        <Title size={168}>
          Share once.
          <br />
          <GradientText from="#7cf5ff" via="#ff7a45">
            Stay in orbit.
          </GradientText>
        </Title>
        <Enter delay={0.3}>
          <Subtitle
            size={44}
            style={{ margin: '64px auto 0', color: '#c4cbe6' }}
          >
            Slides — your talk and your live apps, in one window.
          </Subtitle>
        </Enter>
      </Frame>
    </>
  ),
});
