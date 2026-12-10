import { slide } from '@slides/kit';
import { Launch, Point } from '../parts.tsx';

export default slide({
  title: 'Your live apps, in the flow',
  steps: 1,
  notes:
    'The helix opens into three floating windows. "Click into any app and the Stage follows it, live. Click back and the deck carries on." Step 1: the room never sees a desktop, a notification or a share picker.',
  shot: [
    {
      form: 'apps',
      camera: [0, 1.4, 12],
      target: [0, 2.6, 0],
      palette: ['#9be7ff', '#ffe3a3'],
      spin: 0,
      swirl: 0.03,
      blob: { at: [0, 0.6, -2.5], scale: 0.8, wobble: 0.2 },
    },
    { camera: [-2, 1, 11] },
  ],
  render: () => (
    <Launch label="Live apps" title="Click in." accent="The Stage follows.">
      <Point at={1}>
        No desktop, no notifications, no share picker. Just the app.
      </Point>
    </Launch>
  ),
});
