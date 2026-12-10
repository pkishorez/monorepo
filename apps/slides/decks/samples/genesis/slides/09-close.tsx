import { Enter, SplitText, slide, useTheme } from '@slides/kit';
import { Chrome, serif } from '../parts.tsx';

function Close() {
  const theme = useTheme();
  return (
    <>
      <Chrome name="Sixty a second" />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          background:
            'radial-gradient(ellipse 46% 30% at 50% 50%, rgba(5,4,10,0.72), transparent 80%)',
        }}
      >
        <div style={{ fontFamily: serif, fontSize: 150, lineHeight: 1 }}>
          <SplitText text="Sixty universes" effect="blur" />
          <br />
          <span style={{ fontStyle: 'italic', color: theme.accent }}>
            <SplitText text="every second." effect="blur" delay={0.25} />
          </span>
        </div>
        <Enter delay={0.5}>
          <p style={{ marginTop: 48, fontSize: 38, color: theme.muted }}>
            Be kind to them: animate transform and opacity.
          </p>
        </Enter>
      </div>
    </>
  );
}

export default slide({
  title: 'Close: sixty a second',
  notes:
    'The camera pulls all the way back: the numbers dissolve into a galaxy. "Sixty of these every second. Be kind to them." One practical ask: next time you animate, reach for transform and opacity first. Leave this up for questions.',
  shot: {
    form: 'galaxy',
    camera: [0, 8, 13],
    target: [0, -1, 0],
    palette: ['#ffcf8a', '#6f86ff'],
    spin: 0.06,
    swirl: 0.25,
    glow: 1.15,
    flight: 0.9,
  },
  render: () => <Close />,
});
