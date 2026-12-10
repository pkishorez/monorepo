import { Counter, slide } from '@slides/kit';
import { Headline, Hud, Readout } from '../parts.tsx';

export default slide({
  title: '2,847 deploys',
  steps: 2,
  notes:
    'The skyline collapses into one number. "Two thousand eight hundred and forty-seven deploys to production." Step 1: that is eleven every working day. Step 2: and the median deploy was smaller than ninety lines.',
  shot: [
    {
      form: 'total',
      camera: [0, 2.6, 11],
      target: [0, 3.2, 0],
      palette: ['#35e9ff', '#ff2fb4'],
      glow: 1.4,
    },
    { camera: [-2, 2, 10] },
    { camera: [2, 1.8, 10] },
  ],
  render: () => (
    <>
      <Hud channel="Total" />
      <Headline kicker="Deploys to production" title="One every 46 minutes.">
        <Readout at={1}>
          <Counter to={11} duration={0.6} /> per working day
        </Readout>
        <Readout at={2}>median size: 87 lines</Readout>
      </Headline>
    </>
  ),
});
