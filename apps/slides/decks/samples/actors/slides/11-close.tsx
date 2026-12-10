import {
  Columns,
  Drifting,
  Frame,
  Knot,
  Layer,
  Lights,
  Scene,
  Stagger,
  Title,
  slide,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Prompt } from '../parts.tsx';

const points = [
  ['Actors', 'small state machines, in one tree'],
  ['Messages', 'the only way anything changes'],
  ['Snapshot', 'the whole app, one value, with a past'],
  ['Effect', 'does the work, scoped to a State'],
  ['React', 'only draws'],
];

function Close() {
  const theme = useTheme();
  return (
    <>
      <Layer style={{ left: 1060, opacity: 0.85 }}>
        <Scene camera={[0, 0, 6.5]}>
          <Lights intensity={0.8} />
          <Drifting speed={0.12}>
            <Knot scale={0.95} speed={0.15} color={C.green} />
          </Drifting>
        </Scene>
      </Layer>
      <Layer
        style={{
          background:
            'radial-gradient(900px circle at 1480px 540px, transparent 0%, rgba(5,8,7,0.35) 70%)',
          pointerEvents: 'none',
        }}
      />
      <Frame>
        <Columns ratio={[1.7, 1]}>
          <div>
            <Prompt>exit 0</Prompt>
            <Title size={120} style={{ marginTop: 26 }}>
              Actors,
              <br />
              <span style={{ color: C.green }}>not components.</span>
            </Title>
            <Stagger
              at={0}
              delay={0.2}
              gap={0.05}
              effect="left"
              style={{ marginTop: 64, display: 'grid', gap: 16 }}
            >
              {points.map(([word, line]) => (
                <div
                  key={word}
                  style={{
                    fontSize: 34,
                    display: 'flex',
                    gap: 24,
                    alignItems: 'baseline',
                  }}
                >
                  <span
                    style={{
                      fontFamily: theme.mono,
                      fontSize: 28,
                      color: C.green,
                      width: 190,
                    }}
                  >
                    {word}
                  </span>
                  <span style={{ color: C.muted }}>{line}</span>
                </div>
              ))}
            </Stagger>
          </div>
          <div />
        </Columns>
      </Frame>
      <div
        style={{
          position: 'absolute',
          left: 120,
          bottom: 70,
          fontFamily: theme.mono,
          fontSize: 24,
          color: C.muted,
        }}
      >
        @kestack/kabuki · README → Big picture
      </div>
    </>
  );
}

export default slide({
  title: 'Actors, not components',
  notes:
    'To close: an app as one tree of Actors. Messages are the only way anything changes; the whole app is one Snapshot, so its past is data too; Effect does the work, scoped to the State that wants it; React only draws. The README’s Big picture is the place to start. Questions.',
  transition: 'fade',
  render: () => (
    <>
      <Backdrop x="78%" y="50%" glow={0.12} />
      <Close />
    </>
  ),
});
