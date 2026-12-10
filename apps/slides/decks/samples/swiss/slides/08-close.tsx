import { Enter, SplitText, slide, useTheme } from '@slides/kit';
import { Folio, grotesk, red } from '../parts.tsx';

function Close() {
  const theme = useTheme();
  return (
    <>
      <Folio />
      <div style={{ position: 'absolute', left: 96, bottom: 110 }}>
        <h1
          style={{
            fontFamily: grotesk,
            fontWeight: 800,
            fontStretch: '75%',
            fontSize: 230,
            lineHeight: 0.84,
            letterSpacing: '-0.045em',
            margin: 0,
          }}
        >
          <SplitText text="Now break" effect="rise" />
          <br />
          <span style={{ color: red }}>
            <SplitText text="them." effect="rise" delay={0.1} />
          </span>
        </h1>
        <Enter delay={0.3}>
          <p style={{ marginTop: 36, fontSize: 34, color: theme.muted }}>
            Once you know why each one is there.
          </p>
        </Enter>
      </div>
    </>
  );
}

export default slide({
  title: 'Close: Now break them',
  notes:
    'The type lets go and drifts apart; the slabs all stand up. "Rules are defaults with reasons. Learn the reason, and then break them on purpose." Leave this up for questions.',
  shot: {
    form: 'loose',
    camera: [0, 3, 15],
    target: [-6, 0, 0],
    swirl: 0.5,
    spin: 0.04,
    slabs: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  render: () => <Close />,
});
