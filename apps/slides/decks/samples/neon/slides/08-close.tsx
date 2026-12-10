import { Enter, slide, useTheme } from '@slides/kit';
import { Hud, cyan } from '../parts.tsx';

function Close() {
  const theme = useTheme();
  return (
    <>
      <Hud channel="End of tape" />
      <Enter
        delay={0.5}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 120,
          textAlign: 'center',
          fontFamily: theme.mono,
          fontSize: 34,
          color: cyan,
          letterSpacing: '0.08em',
        }}
      >
        Ship small. Ship often. Make going back cheap.
      </Enter>
    </>
  );
}

export default slide({
  title: 'Close: Ship small',
  notes:
    'The numbers become the ask, written in light above the floor. "Ship small, ship often, and make going back cheap. That is the whole year." Leave this up while the floor keeps rolling.',
  shot: {
    form: 'ship',
    camera: [0, 2.5, 12],
    target: [0, 3, 0],
    palette: ['#ff2fb4', '#ffd23f'],
    glow: 1.5,
    flight: 0.8,
  },
  render: () => <Close />,
});
