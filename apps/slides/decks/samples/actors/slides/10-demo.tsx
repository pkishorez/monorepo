import {
  Enter,
  Frame,
  Pulse,
  Scramble,
  Title,
  slide,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Prompt } from '../parts.tsx';

function Demo() {
  const theme = useTheme();
  return (
    <Frame>
      <Prompt>08 · live</Prompt>
      <Title
        size={200}
        style={{
          marginTop: 30,
          display: 'flex',
          alignItems: 'center',
          gap: 48,
        }}
      >
        <Scramble text="Live demo" duration={0.7} />
        <Pulse
          scale={1.12}
          duration={0.8}
          style={{ color: C.green, display: 'inline-block' }}
        >
          →
        </Pulse>
      </Title>
      <Enter
        delay={0.25}
        style={{
          marginTop: 56,
          fontSize: 46,
          color: C.muted,
          maxWidth: 1300,
          lineHeight: 1.3,
        }}
      >
        <span style={{ color: C.ink }}>Opening an app</span>: every concept in
        one story, drawn as the tree. Send a Message, watch the Snapshot, travel
        back.
      </Enter>
      <Enter
        delay={0.4}
        style={{
          marginTop: 72,
          display: 'inline-flex',
          gap: 22,
          alignItems: 'center',
          padding: '22px 32px',
          borderRadius: 16,
          background: 'rgba(90,184,255,0.08)',
          boxShadow: 'inset 0 0 0 1.5px rgba(90,184,255,0.4)',
          fontFamily: theme.mono,
          fontSize: 28,
          color: C.blue,
        }}
      >
        <span
          style={{
            width: 14,
            height: 14,
            borderRadius: 99,
            background: C.blue,
            boxShadow: `0 0 18px ${C.blue}`,
          }}
        />
        click into the editor window · /demos/opening-an-app
      </Enter>
    </Frame>
  );
}

export default slide({
  title: 'Live demo →',
  notes:
    'Demo time. Click into the editor window; the Stage shows it live. Open the docs app at /demos/opening-an-app. Show, in order: the tree drawn from the Blueprint; send a Message and watch exactly one Instance change; open the History and travel back a few entries, then send a new Message to grow a Branch. If the demo fails, the previous four slides are the fallback.',
  transition: 'zoom',
  render: () => (
    <>
      <Backdrop floor x="20%" y="30%" glow={0.14} color={C.blue} />
      <Demo />
    </>
  ),
});
