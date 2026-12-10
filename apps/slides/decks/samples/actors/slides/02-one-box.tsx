import { Enter, Layer, Reveal, slide, useTheme } from '@slides/kit';
import { Backdrop, C, Node, Prompt } from '../parts.tsx';

function Body() {
  const theme = useTheme();
  return (
    <Layer>
      <div style={{ position: 'absolute', left: 120, top: 110 }}>
        <Prompt>01 · the shape</Prompt>
      </div>
      <Node
        morph="app"
        x={960}
        y={500}
        w={620}
        h={320}
        label="App"
        kind="root"
        size={96}
        active
      />
      <Reveal
        at={0}
        effect="fade"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 740,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: theme.display,
            fontSize: 64,
            fontWeight: 600,
            letterSpacing: '-0.03em',
          }}
        >
          Start with one box.
        </div>
      </Reveal>
      <Reveal
        at={1}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 840,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 42, color: C.muted }}>
          Everything a person can see or do lives in it.{' '}
          <span style={{ color: C.green }}>Now split it.</span>
        </div>
      </Reveal>
      <Enter
        effect="fade"
        delay={0.2}
        style={{
          position: 'absolute',
          right: 120,
          top: 110,
          fontFamily: theme.mono,
          fontSize: 24,
          color: C.muted,
        }}
      >
        state · messages · children
      </Enter>
    </Layer>
  );
}

export default slide({
  title: 'Start with one box',
  notes:
    'Forget components for a moment. Picture the whole app as one box: everything a person can see or do. Press once: we are going to split this box, and the way we split it is the whole talk.',
  steps: 1,
  transition: 'zoom',
  render: () => (
    <>
      <Backdrop x="50%" y="46%" glow={0.12} />
      <Body />
    </>
  ),
});
