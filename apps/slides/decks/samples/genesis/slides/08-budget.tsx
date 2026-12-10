import { Reveal, slide, useTheme } from '@slides/kit';
import { Chrome, Shade } from '../parts.tsx';

function Budget() {
  const theme = useTheme();
  return (
    <>
      <Shade side="bottom" />
      <Chrome name="The budget" />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 130,
          textAlign: 'center',
        }}
      >
        <Reveal at={1}>
          <p style={{ margin: 0, fontSize: 44, color: theme.foreground }}>
            Parse, style, layout, paint, composite: all of it, inside one
            breath.
          </p>
        </Reveal>
        <Reveal at={2}>
          <p style={{ margin: '20px 0 0', fontSize: 34, color: theme.muted }}>
            Miss it and the frame is dropped. The eye notices before you do.
          </p>
        </Reveal>
      </div>
    </>
  );
}

export default slide({
  title: 'The budget: 16.6 ms',
  steps: 2,
  notes:
    'The whole universe writes its own number: sixteen point six milliseconds, one sixtieth of a second. Step 1: everything we just saw fits inside it. Step 2: miss it and the frame is dropped; people feel jank before they can name it.',
  shot: [
    {
      form: 'budget',
      camera: [0, 0.6, 12],
      target: [0, 0.8, 0],
      palette: ['#ffcf8a', '#ff7a45'],
      spin: 0,
      swirl: 0.05,
      glow: 1.3,
    },
    { camera: [0, 0.3, 11] },
    { camera: [0, 0, 10], swirl: 0.12 },
  ],
  render: () => <Budget />,
});
