import { Enter, SplitText, slide, useTheme } from '@slides/kit';
import { Chrome, serif } from '../parts.tsx';

function Cover() {
  const theme = useTheme();
  return (
    <>
      <Chrome name="Sixteen milliseconds" />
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
            'radial-gradient(ellipse 48% 36% at 50% 52%, rgba(5,4,10,0.7), transparent 80%)',
        }}
      >
        <div
          style={{
            fontFamily: serif,
            fontSize: 220,
            lineHeight: 0.92,
            letterSpacing: '-0.02em',
          }}
        >
          <SplitText text="Sixteen" effect="blur" by="char" />
          <br />
          <span style={{ fontStyle: 'italic', color: theme.accent }}>
            <SplitText
              text="milliseconds"
              effect="blur"
              by="char"
              delay={0.2}
            />
          </span>
        </div>
        <Enter delay={0.5}>
          <p
            style={{
              marginTop: 56,
              fontSize: 40,
              color: theme.muted,
              letterSpacing: '0.01em',
            }}
          >
            The life of one frame, told as the birth of a universe.
          </p>
        </Enter>
      </div>
    </>
  );
}

export default slide({
  title: 'Cover: Sixteen milliseconds',
  notes:
    'Let the dust drift for a beat; move the mouse and it parts like a torch through smoke. "Every time your screen changes, a small universe is born and dies in sixteen milliseconds. This talk follows one frame from bytes to light." Then press on: the camera flies into the dust.',
  shot: {
    camera: [0, 3, 26],
    target: [0, 0, 0],
    form: 'dust',
    palette: ['#6f86ff', '#ffcf8a'],
    swirl: 0.8,
    spin: 0.03,
    glow: 1.1,
    light: '#ffd9a0',
  },
  render: () => <Cover />,
});
