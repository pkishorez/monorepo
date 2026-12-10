import { slide } from '@slides/kit';
import { Headline, Hud, Readout } from '../parts.tsx';

export default slide({
  title: 'Month by month',
  steps: 2,
  notes:
    'The number falls apart into twelve towers, January to December. "It was not a steady climb." Step 1: July dipped: that is the month we froze deploys for the migration. Step 2: November peaked at three hundred and thirty-four, after the preview environments landed.',
  shot: [
    {
      form: 'bars',
      camera: [-3, 3, 8.5],
      target: [0.5, 3.2, 0],
      palette: ['#5a1bff', '#35e9ff'],
      glow: 1.2,
    },
    { camera: [0.5, 2.6, 8], target: [1, 3, 0] },
    { camera: [6, 2.8, 7.5], target: [3.5, 3.4, 0] },
  ],
  render: () => (
    <>
      <Hud channel="Monthly" />
      <Headline kicker="Deploys per month" title="Not a steady climb.">
        <Readout at={1}>jul: 189 · deploy freeze for the migration</Readout>
        <Readout at={2}>nov: 334 · preview environments land</Readout>
      </Headline>
    </>
  ),
});
