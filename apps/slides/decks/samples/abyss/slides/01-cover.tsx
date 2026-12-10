import { Enter, SplitText, slide, useTheme } from '@slides/kit';
import { Pool, display } from '../parts.tsx';

function Cover() {
  const theme = useTheme();
  return (
    <>
      <Pool />
      <div style={{ position: 'absolute', left: 140, bottom: 150 }}>
        <Enter effect="fade">
          <div
            style={{
              fontFamily: theme.mono,
              fontSize: 22,
              letterSpacing: '0.34em',
              textTransform: 'uppercase',
              color: theme.accent,
            }}
          >
            A dive into observability
          </div>
        </Enter>
        <h1
          style={{
            fontFamily: display,
            fontWeight: 300,
            fontSize: 200,
            lineHeight: 0.95,
            letterSpacing: '-0.03em',
            margin: '30px 0 0',
          }}
        >
          <SplitText text="Signals" effect="blur" by="char" />
          <br />
          <span style={{ fontStyle: 'italic', color: theme.accent }}>
            <SplitText text="from the deep" effect="blur" delay={0.2} />
          </span>
        </h1>
      </div>
    </>
  );
}

export default slide({
  title: 'Cover: Signals from the deep',
  notes:
    'Open near the surface: the light is still blue up here. Move the mouse and the plankton swarms toward it like a diver\'s torch. "Production is an ocean. Today we dive to the bottom of it with nothing but the signals our systems give off." Press on to start the descent.',
  shot: {
    camera: [0, 2, 16],
    target: [-3, 1, 0],
    form: 'snow',
    palette: ['#0b6e8a', '#9ff6ff'],
    swirl: 0.9,
    spin: 0.02,
    glow: 1.1,
    light: '#7ff7ff',
  },
  render: () => <Cover />,
});
