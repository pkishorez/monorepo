import { slide } from '@slides/kit';
import { Caption, Surface } from '../parts.tsx';

export default slide({
  title: 'The one that glows wrong',
  steps: 2,
  notes:
    'A knot of the school breaks away and burns pink. "This is the incident: not the school, the few that glow wrong." Step 1: you find it by asking why, not how many: high-cardinality fields, the user, the build, the region. Step 2: the camera swims up to it. Then you open its trace and follow the current home.',
  shot: [
    {
      form: 'anomaly',
      spin: 0,
      palette: ['#1da6c4', '#ff4fb8'],
      camera: [-1, 4, 12],
      target: [-1.5, 0.5, 0],
      glow: 1.3,
      light: '#ff7ad9',
    },
    { camera: [3, 4, 10], target: [1.4, 1.2, 0.5] },
    { camera: [6.5, 3.2, 6.5], target: [2.7, 1.6, 1], swirl: 0.15 },
  ],
  render: () => (
    <Caption
      label="−4,100 m · The incident"
      title="Find the one that glows wrong."
    >
      <Surface at={1}>
        Ask why, not how many: which user, which build, which region.
      </Surface>
      <Surface at={2}>
        Then open its trace, and follow the current home.
      </Surface>
    </Caption>
  ),
});
