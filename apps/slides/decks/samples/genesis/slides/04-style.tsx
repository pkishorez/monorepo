import { slide } from '@slides/kit';
import { Beat, Chrome, Column, Line, Shade } from '../parts.tsx';

export default slide({
  title: 'Style: every node finds its rules',
  steps: 1,
  notes:
    'Same tree, new colours: nothing moved, but every node now knows what it looks like. "Style matching walks every node against every rule." Step 1: this is why deep selectors and huge stylesheets cost time on every frame that touches them.',
  shot: [
    {
      camera: [-6, 2.5, 10],
      target: [-2.6, 0.6, 0],
      palette: ['#5ee6c8', '#ff6fa8'],
      spin: 0.2,
      swirl: 0.15,
    },
    { palette: ['#9b7bff', '#5ee6c8'] },
  ],
  render: () => (
    <>
      <Shade />
      <Chrome name="Style" />
      <Column>
        <Line>Style: every node finds its rules.</Line>
        <Beat at={1}>
          Nothing moves, but everything changes colour. Each selector is matched
          against each node.
        </Beat>
      </Column>
    </>
  ),
});
