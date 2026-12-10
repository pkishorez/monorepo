import { slide } from '@slides/kit';
import { Launch, Point } from '../parts.tsx';

export default slide({
  title: 'Written in TSX',
  steps: 1,
  notes:
    'The window folds into angle brackets. "Every slide is a TSX file: React, Motion and three.js, so anything a browser can draw can be on a slide." Step 1: and because it is code, an agent can write it with you.',
  shot: [
    {
      form: 'code',
      camera: [3, 0.6, 11],
      target: [3.4, 0.3, 0],
      palette: ['#9be7ff', '#c6a8ff'],
      spin: 0,
      swirl: 0.05,
      blob: { at: [-1.2, -2.4, -1.5], scale: 0.65, wobble: 0.3 },
    },
    { camera: [5, 0.2, 10] },
  ],
  render: () => (
    <Launch
      label="Made of code"
      title="Every slide is"
      accent="a TSX file."
      align="right"
    >
      <Point at={1}>
        React, Motion and three.js. Anything a browser can draw. An agent can
        write it with you.
      </Point>
    </Launch>
  ),
});
