import { slide } from '@slides/kit';
import { Launch, Point } from '../parts.tsx';

export default slide({
  title: 'One window, shared once',
  steps: 1,
  notes:
    'The dust snaps into a single glowing window, and the drop settles inside it. "Slides is one window. You share it once." Step 1: decks, live apps and demos all play inside it; the share picker never opens again.',
  shot: [
    {
      form: 'window',
      camera: [-2, 0.4, 10],
      target: [-3.2, 0, 0],
      palette: ['#c6a8ff', '#9be7ff'],
      swirl: 0.04,
      spin: 0,
      blob: { at: [0, 0, 0], scale: 1.1, wobble: 0.18 },
    },
    { camera: [1, 0.2, 9.5] },
  ],
  render: () => (
    <Launch
      label="The idea"
      title="One window."
      accent="Shared once."
      align="left"
    >
      <Point at={1}>
        Decks, live apps and demos all play inside it. The share picker never
        opens again.
      </Point>
    </Launch>
  ),
});
