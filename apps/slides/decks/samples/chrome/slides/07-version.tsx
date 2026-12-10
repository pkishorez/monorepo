import { slide } from '@slides/kit';
import { Launch, Point } from '../parts.tsx';

export default slide({
  title: 'Slides 1.0',
  steps: 1,
  notes:
    'The windows collapse into the version number, with the drop swelling behind it. "Slides one point oh." Step 1: macOS first, free for your next talk.',
  shot: [
    {
      form: 'version',
      camera: [0, 0.2, 10],
      target: [-3.4, 0, 0],
      palette: ['#ffe3a3', '#ffb3e1'],
      spin: 0,
      swirl: 0.04,
      glow: 0.7,
      blob: { at: [0.8, 0.2, -4.5], scale: 2.6, wobble: 0.15 },
    },
    { camera: [-1.5, 0.2, 9] },
  ],
  render: () => (
    <Launch label="Available today" title="Slides" accent="1.0" align="left">
      <Point at={1}>macOS first. Free for your next talk.</Point>
    </Launch>
  ),
});
