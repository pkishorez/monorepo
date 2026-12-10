import {
  Counter,
  Eyebrow,
  Frame,
  Globe,
  Layer,
  Scene,
  Stagger,
  Title,
  slide,
  useTheme,
} from '@slides/kit';
import { Brand, Mark, Scrim } from '../parts/chrome.tsx';

function Stat({
  to,
  from = 0,
  label,
  suffix = '',
}: {
  readonly to: number;
  readonly from?: number;
  readonly label: string;
  readonly suffix?: string;
}) {
  const theme = useTheme();
  return (
    <div
      style={{ borderTop: `1px solid rgba(124,245,255,0.25)`, paddingTop: 28 }}
    >
      <div
        style={{
          fontFamily: theme.display,
          fontSize: 96,
          fontWeight: 500,
          lineHeight: 1,
          color: theme.foreground,
        }}
      >
        <Counter to={to} from={from} suffix={suffix} duration={1.1} />
      </div>
      <div
        style={{
          fontFamily: theme.mono,
          fontSize: 22,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: theme.muted,
          marginTop: 20,
        }}
      >
        {label}
      </div>
    </div>
  );
}

export default slide({
  title: 'One flow: the numbers',
  transition: 'flip',
  notes:
    'The world your audience sees now turns in one piece. Read the three numbers as they land: one window shared, zero re-shares during the talk (it counts down from the usual dozen), and a 1920-pixel canvas that scales to any screen. Then move on to how a slide is made.',
  render: () => (
    <>
      <Layer style={{ left: 1060 }}>
        <Scene camera={[0, 0, 7.4]}>
          <Globe points={2600} radius={2.3} speed={0.12} />
          <Globe points={500} radius={2.75} speed={-0.05} color="#ff7a45" />
        </Scene>
      </Layer>
      <Scrim from="left" strength={0.9} />
      <Brand />
      <Mark />
      <Frame style={{ paddingRight: 820 }}>
        <Eyebrow>One flow</Eyebrow>
        <Title size={92}>Your slides and your live apps, in one flow.</Title>
        <Stagger
          delay={0.15}
          gap={0.06}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 48,
            marginTop: 96,
            width: 900,
          }}
        >
          <Stat to={1} label="Window shared" />
          <Stat to={0} from={12} label="Re-shares" />
          <Stat to={1920} label="Pixel canvas" />
        </Stagger>
      </Frame>
    </>
  ),
});
