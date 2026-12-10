import { slide } from '@slides/kit';
import { Headline, Hud, Readout } from '../parts.tsx';

export default slide({
  title: 'Incidents: the mountains',
  steps: 1,
  notes:
    'The ring unrolls into a mountain range across the floor. "Shipping more did not mean breaking more. These are our incidents: nine peaks, all year." Step 1: every peak has a written review, and six of the nine led to a guard in the pipeline.',
  shot: [
    {
      form: 'peaks',
      camera: [0, 6, 14],
      target: [0, 0.5, -2],
      palette: ['#5a1bff', '#ff2fb4'],
      glow: 1.1,
      swirl: 0.05,
    },
    { camera: [-5, 3, 10], target: [0, 0.8, -3] },
  ],
  render: () => (
    <>
      <Hud channel="Incidents" />
      <Headline kicker="Sev-1 and Sev-2" title="Nine peaks all year.">
        <Readout at={1}>6 of 9 became a guard in the pipeline</Readout>
      </Headline>
    </>
  ),
});
