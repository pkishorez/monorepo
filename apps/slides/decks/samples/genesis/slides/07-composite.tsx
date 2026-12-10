import { slide } from '@slides/kit';
import { Beat, Chrome, Column, Line, Shade } from '../parts.tsx';

export default slide({
  title: 'Composite: layers stack into one',
  steps: 2,
  notes:
    'The star splits into layers and we see them from the side. "Painted layers go to the GPU, which stacks them into one image." Step 1: moving a layer is nearly free; the GPU just shifts it. Step 2: the camera swings round to face them, and they read as one picture: that is what you see.',
  shot: [
    {
      form: 'layers',
      camera: [10, 3, 5],
      target: [-0.5, 0, 2.5],
      palette: ['#6f86ff', '#ffcf8a'],
      spin: 0,
      swirl: 0.03,
      glow: 0.7,
      light: '#ffd9a0',
    },
    { camera: [8, 1.5, 8] },
    { camera: [-1, 0, 12], target: [-4.6, 0, 0] },
  ],
  render: () => (
    <>
      <Shade />
      <Chrome name="Composite" />
      <Column>
        <Line>Composite: the layers stack into one.</Line>
        <Beat at={1}>
          The GPU holds each painted layer. Sliding one is almost free.
        </Beat>
        <Beat at={2}>From the front they are one picture: your frame.</Beat>
      </Column>
    </>
  ),
});
