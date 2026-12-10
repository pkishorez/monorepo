import { slide } from '@slides/kit';
import { Launch, Point } from '../parts.tsx';

export default slide({
  title: 'Presenting is broken',
  steps: 2,
  notes:
    'The drop shrinks and slides right, the halo scatters into dust. "Presenting software is broken." Step 1: you share a deck, then stop, then share an app, then stop. Step 2: and every switch is a moment the room stops listening.',
  shot: [
    {
      camera: [0, 0.3, 11],
      target: [0, 0, 0],
      form: 'dust',
      swirl: 0.6,
      spin: 0.03,
      blob: { at: [3.6, 0, 0], scale: 0.9, wobble: 0.5 },
    },
    { blob: { at: [3.4, 0.4, 0], scale: 0.8, wobble: 0.45 } },
    { blob: { at: [3.2, -0.2, 0], scale: 0.7, wobble: 0.55 }, swirl: 0.9 },
  ],
  render: () => (
    <Launch label="The problem" title="Presenting is" accent="broken.">
      <Point at={1}>
        Share the deck. Stop. Share the app. Stop. Share the deck.
      </Point>
      <Point at={2}>Every switch is a moment the room stops listening.</Point>
    </Launch>
  ),
});
