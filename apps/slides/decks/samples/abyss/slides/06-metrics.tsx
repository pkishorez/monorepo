import { slide } from '@slides/kit';
import { Caption, Surface } from '../parts.tsx';

export default slide({
  title: 'Metrics are a school',
  steps: 1,
  notes:
    'The jellyfish breaks into a school, wheeling as one. "Metrics are the school: thousands of points, and you only watch the shape." Step 1: averages tell you the school is fine. They never tell you about the one fish swimming wrong.',
  shot: [
    {
      form: 'school',
      camera: [0, 5, 12],
      target: [-3, 0, 0],
      palette: ['#1da6c4', '#b8fff4'],
      swirl: 0.3,
      spin: 0.18,
      glow: 1.1,
      light: '#7ff7ff',
    },
    { camera: [-2, 3, 10] },
  ],
  render: () => (
    <Caption label="−3,400 m · Metrics" title="Metrics are a school.">
      <Surface at={1}>
        Thousands of points, one shape. The average says all is well.
      </Surface>
    </Caption>
  ),
});
