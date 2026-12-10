import { Enter, SplitText, slide, useTheme } from '@slides/kit';
import { Hud, cyan, display, pink } from '../parts.tsx';

function Cover() {
  const theme = useTheme();
  return (
    <>
      <Hud channel="Year in review" />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 190,
          textAlign: 'center',
        }}
      >
        <Enter effect="fade">
          <div
            style={{
              fontFamily: theme.mono,
              fontSize: 28,
              letterSpacing: '0.5em',
              color: cyan,
            }}
          >
            PLATFORM TEAM · 2026
          </div>
        </Enter>
        <h1
          style={{
            fontFamily: display,
            fontWeight: 900,
            fontSize: 150,
            lineHeight: 1,
            letterSpacing: '0.04em',
            margin: '26px 0 0',
            textShadow: `0 0 40px ${pink}`,
          }}
        >
          <SplitText text="THE YEAR" by="char" effect="rise" />
          <br />
          <span style={{ color: pink }}>
            <SplitText text="IN DEPLOYS" by="char" effect="rise" delay={0.12} />
          </span>
        </h1>
      </div>
    </>
  );
}

export default slide({
  title: 'Cover: The year in deploys',
  notes:
    'Synthwave on purpose: a year of shipping deserves a soundtrack. The city on the horizon is our deploys, one tower per fortnight. Move the pointer over the floor and the grid lights up under it. "This is our year, in deploys." The numbers in this deck are illustrative.',
  shot: {
    form: 'skyline',
    camera: [0, 2.2, 16],
    target: [0, 2.6, -6],
    palette: ['#5a1bff', '#ff2fb4'],
    glow: 1.3,
    light: '#35e9ff',
  },
  render: () => <Cover />,
});
