import { slide } from '@slides/kit';
import { Headline, Hud, Readout } from '../parts.tsx';

export default slide({
  title: 'Who shipped',
  steps: 2,
  notes:
    'The line curls into a ring: who shipped. "Four teams, and nobody owns more than four in ten." Step 1: payments shipped the most, thirty-eight percent. Step 2: the smallest slice is the mobile team, and fourteen percent is their best year yet.',
  shot: [
    {
      form: 'donut',
      camera: [0, 3, 13],
      target: [0, 3.6, 0],
      palette: ['#ff2fb4', '#35e9ff'],
      spin: 0,
      glow: 1.3,
    },
    { camera: [3, 3.5, 11] },
    { camera: [-3, 2, 11] },
  ],
  render: () => (
    <>
      <Hud channel="Teams" />
      <Headline kicker="Share of deploys" title="Nobody owns the pipeline.">
        <Readout at={1}>payments 38% · checkout 27% · search 21%</Readout>
        <Readout at={2}>mobile 14%: their best year yet</Readout>
      </Headline>
    </>
  ),
});
