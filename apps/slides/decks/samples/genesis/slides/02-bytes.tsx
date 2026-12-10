import { slide } from '@slides/kit';
import { Beat, Chrome, Column, Line, Shade } from '../parts.tsx';

export default slide({
  title: 'Before the frame: only bytes',
  steps: 2,
  notes:
    'We are inside the dust now. "Before the first frame there is nothing on screen, only bytes on the wire." Step 1: the three kinds of matter, HTML, CSS and JavaScript. Step 2: nothing has shape yet; the browser has to give it one, and the clock is already running.',
  shot: [
    {
      camera: [7, 1.5, 12],
      target: [-3, 0, 0],
      swirl: 1.1,
      spin: 0.05,
      glow: 0.9,
    },
    { camera: [5, 0.8, 8] },
    { camera: [3, 0.2, 5.5], swirl: 1.4 },
  ],
  render: () => (
    <>
      <Shade />
      <Chrome name="Bytes" />
      <Column>
        <Line>Before the frame, only bytes.</Line>
        <Beat at={1}>
          HTML, CSS and JavaScript arrive as loose matter: text with no shape,
          no size, no colour.
        </Beat>
        <Beat at={2}>The clock starts the moment they land.</Beat>
      </Column>
    </>
  ),
});
