import { slide } from '@slides/kit';
import { Beat, Chrome, Column, Line, Shade } from '../parts.tsx';

export default slide({
  title: 'Parse: bytes collapse into a tree',
  steps: 1,
  notes:
    'The dust pulls itself into a tree: that is parsing. "The parser reads the bytes once, top to bottom, and every tag becomes a node." Step 1: the tree is the DOM, the one structure everything after this walks.',
  shot: [
    {
      form: 'tree',
      camera: [4, 1, 13],
      target: [-3.4, 0.4, 0],
      palette: ['#ffcf8a', '#ff8f6b'],
      swirl: 0.1,
      spin: 0.12,
      glow: 1,
    },
    { camera: [2, 2.5, 11] },
  ],
  render: () => (
    <>
      <Shade />
      <Chrome name="Parse" />
      <Column>
        <Line>Parse: the bytes collapse into a tree.</Line>
        <Beat at={1}>
          Every tag becomes a node. The DOM is the shape the rest of the frame
          walks.
        </Beat>
      </Column>
    </>
  ),
});
