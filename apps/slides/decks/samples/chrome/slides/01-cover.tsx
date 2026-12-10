import { Enter, slide, useTheme } from '@slides/kit';
import { Mast, chrome, display } from '../parts.tsx';

function Cover() {
  const theme = useTheme();
  return (
    <>
      <Mast label="Introducing" />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 120,
          textAlign: 'center',
        }}
      >
        <Enter effect="blur" distance={30}>
          <h1
            style={{
              fontFamily: display,
              fontWeight: 800,
              fontSize: 260,
              lineHeight: 0.9,
              letterSpacing: '-0.05em',
              margin: 0,
              ...chrome,
            }}
          >
            Slides
          </h1>
        </Enter>
        <Enter delay={0.2}>
          <p style={{ marginTop: 30, fontSize: 40, color: theme.muted }}>
            Present like the room is the product.
          </p>
        </Enter>
      </div>
    </>
  );
}

export default slide({
  title: 'Cover: Introducing Slides',
  notes:
    'Lights down, the chrome drop turns in its halo. Move the pointer: the highlight slides across the metal like a studio light. "Today we are launching Slides." Let it sit, then press on.',
  shot: {
    camera: [0, 0.6, 11],
    target: [0, 1.1, 0],
    form: 'halo',
    palette: ['#9be7ff', '#ffb3e1'],
    spin: 0.08,
    swirl: 0.1,
    glow: 0.55,
    blob: { at: [0, 1.5, 0], scale: 1.9, wobble: 0.22 },
  },
  render: () => <Cover />,
});
