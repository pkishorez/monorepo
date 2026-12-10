import { Enter, slide, useTheme } from '@slides/kit';
import { Mast, chrome, display, slick } from '../parts.tsx';

function Close() {
  const theme = useTheme();
  return (
    <>
      <Mast label="One more thing" />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 130,
          textAlign: 'center',
        }}
      >
        <Enter effect="blur" distance={24}>
          <h1
            style={{
              fontFamily: display,
              fontWeight: 800,
              fontSize: 132,
              lineHeight: 1,
              letterSpacing: '-0.04em',
              margin: 0,
            }}
          >
            <span style={chrome}>This deck</span>{' '}
            <span style={slick}>was a slide.</span>
          </h1>
        </Enter>
        <Enter delay={0.25}>
          <p style={{ marginTop: 28, fontSize: 38, color: theme.muted }}>
            Every frame you just saw is a TSX file in one folder.
          </p>
        </Enter>
      </div>
    </>
  );
}

export default slide({
  title: 'Close: This deck was Slides',
  notes:
    'The number scatters into a slow galaxy around the drop. The reveal: "Everything you just saw was made in Slides: eight TSX files and one world." Then take questions with this on screen.',
  shot: {
    form: 'orbit',
    camera: [0, 4.5, 12],
    target: [0, 1.2, 0],
    palette: ['#9be7ff', '#ffb3e1'],
    spin: 0.07,
    swirl: 0.15,
    glow: 0.6,
    blob: { at: [0, 1.6, 0], scale: 1.4, wobble: 0.28 },
    flight: 0.8,
  },
  render: () => <Close />,
});
