import { slide } from '@slides/kit';
import { Beat, Chrome, Column, Line, Shade } from '../parts.tsx';

export default slide({
  title: 'Layout: the tree lies down on a grid',
  steps: 2,
  notes:
    'The tree falls flat into a grid: layout turns structure into geometry. "Every box gets an x, a y, a width and a height." Step 1: change one width and the boxes after it may all move. Step 2: that is why we animate transform and opacity, never width or top: they skip this step entirely.',
  shot: [
    {
      form: 'grid',
      camera: [0, 10, 9],
      target: [-4.4, 0, 0],
      palette: ['#6f86ff', '#e8ecff'],
      spin: 0,
      swirl: 0.04,
      glow: 0.8,
    },
    { camera: [2, 7, 7] },
    { camera: [4, 4, 8], swirl: 0.3 },
  ],
  render: () => (
    <>
      <Shade />
      <Chrome name="Layout" />
      <Column>
        <Line>Layout: the tree lies down on a grid.</Line>
        <Beat at={1}>
          Every box gets a place and a size. Change one width and its neighbours
          move too.
        </Beat>
        <Beat at={2}>
          So animate transform and opacity: they never come back here.
        </Beat>
      </Column>
    </>
  ),
});
