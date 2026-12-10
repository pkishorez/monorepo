import { slide } from '@slides/kit';
import { Headline, Hud, Readout } from '../parts.tsx';

export default slide({
  title: 'Rollback in 90 seconds',
  steps: 1,
  notes:
    'The mountains fold into a number: ninety seconds. "That is how long a rollback takes now, from the button to the old version serving traffic." Step 1: which is the real reason we can deploy eleven times a day: going back is cheap.',
  shot: [
    {
      form: 'rollback',
      camera: [3, 2, 11],
      target: [0, 3.2, 0],
      palette: ['#35e9ff', '#ffd23f'],
      glow: 1.5,
    },
    { camera: [-2, 1.6, 10] },
  ],
  render: () => (
    <>
      <Hud channel="Recovery" />
      <Headline kicker="Button to old version" title="Rollback: 90 seconds.">
        <Readout at={1}>cheap to undo → safe to ship</Readout>
      </Headline>
    </>
  ),
});
