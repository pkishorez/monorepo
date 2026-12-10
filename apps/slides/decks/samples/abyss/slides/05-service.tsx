import { slide } from '@slides/kit';
import { Caption, Surface } from '../parts.tsx';

export default slide({
  title: 'A service is a creature',
  steps: 1,
  notes:
    'The current gathers into a jellyfish. "Each service is a creature: one body, many arms reaching into other services." Step 1: the arms are its outgoing calls. Where they glow brightest, that is where its time goes.',
  shot: [
    {
      form: 'jelly',
      camera: [0, 1, 13],
      target: [-3.6, -1, 0],
      palette: ['#6af0ff', '#ff5cc8'],
      swirl: 0.45,
      spin: 0.12,
      glow: 1.4,
      light: '#ff9be6',
    },
    { camera: [2, -3, 10], target: [-3.6, -2, 0] },
  ],
  render: () => (
    <Caption label="−2,600 m · Services" title="A service is a creature.">
      <Surface at={1}>
        One body, many arms. Each arm is a call it makes; the bright ones are
        where its time goes.
      </Surface>
    </Caption>
  ),
});
