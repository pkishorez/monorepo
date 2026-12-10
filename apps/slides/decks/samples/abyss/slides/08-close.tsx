import { Enter, slide, useTheme } from '@slides/kit';
import { Pool } from '../parts.tsx';

function Close() {
  const theme = useTheme();
  return (
    <>
      <Pool />
      <Enter
        delay={0.6}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 150,
          textAlign: 'center',
          fontSize: 36,
          color: theme.muted,
        }}
      >
        Emit the signal you will need at three in the morning.
      </Enter>
    </>
  );
}

export default slide({
  title: 'Close: bring a light',
  notes:
    'At the bottom, the particles write the ask themselves: bring a light. "Before the next incident, add the signal you will wish you had at three in the morning: a trace id in every log, one wide event per request." Leave this up; it keeps glowing while people ask questions.',
  shot: {
    form: 'light',
    camera: [0, 0.5, 12],
    target: [0, 0.6, 0],
    palette: ['#3bd7f0', '#ff7ad9'],
    swirl: 0.12,
    spin: 0,
    glow: 1.25,
    light: '#7ff7ff',
  },
  render: () => <Close />,
});
