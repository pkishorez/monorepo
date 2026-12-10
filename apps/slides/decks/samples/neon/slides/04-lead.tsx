import { slide } from '@slides/kit';
import { Headline, Hud, Readout } from '../parts.tsx';

export default slide({
  title: 'Lead time falls',
  steps: 1,
  notes:
    'The towers melt into one falling line: lead time, from merged to running in production. "In January it took three days. By December it took forty-one minutes." Step 1: the drop at the left is the week we deleted the manual approval step.',
  shot: [
    {
      form: 'lead',
      camera: [-3, 2.4, 12],
      target: [0, 1.8, 0],
      palette: ['#5a1bff', '#ffd23f'],
      glow: 1.4,
    },
    { camera: [-7, 3.2, 8], target: [-3, 2.4, 0] },
  ],
  render: () => (
    <>
      <Hud channel="Lead time" />
      <Headline kicker="Merge to production" title="3 days → 41 minutes.">
        <Readout at={1}>the cliff: manual approval deleted, week 6</Readout>
      </Headline>
    </>
  ),
});
