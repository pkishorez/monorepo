import { slide } from '@slides/kit';
import { Beat, Chrome, Column, Line, Shade } from '../parts.tsx';

export default slide({
  title: 'Paint: geometry catches fire',
  steps: 1,
  notes:
    'The grid curls up into a star and ignites: paint. "Boxes become pixels: text, borders, shadows, gradients." Step 1: big blurs and wide shadows are where paint time goes; keep them small and still.',
  shot: [
    {
      form: 'star',
      camera: [0, 0.5, 10],
      target: [-3.2, 0, 0],
      palette: ['#8a2a0c', '#ffa860'],
      swirl: 0.35,
      spin: 0.1,
      glow: 1.25,
      light: '#ffb36b',
    },
    { camera: [1, 0, 8], glow: 1.5 },
  ],
  render: () => (
    <>
      <Shade />
      <Chrome name="Paint" />
      <Column>
        <Line>Paint: the geometry catches fire.</Line>
        <Beat at={1}>
          Boxes become pixels. Shadows and blurs burn the most fuel, so keep
          them small and still.
        </Beat>
      </Column>
    </>
  ),
});
