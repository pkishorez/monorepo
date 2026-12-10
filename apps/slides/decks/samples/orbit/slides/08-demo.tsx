import {
  Aurora,
  Frame,
  GridLines,
  Pulse,
  SplitText,
  Title,
  Typewriter,
  slide,
  useTheme,
} from '@slides/kit';
import { Brand, Mark } from '../parts/chrome.tsx';

function Live() {
  const theme = useTheme();
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 18,
        padding: '14px 30px',
        borderRadius: 999,
        background: 'rgba(255,122,69,0.12)',
        boxShadow: 'inset 0 0 0 1px rgba(255,122,69,0.5)',
        fontFamily: theme.mono,
        fontSize: 26,
        letterSpacing: '0.3em',
        color: theme.accent2,
        marginBottom: 56,
      }}
    >
      <Pulse scale={1.5} duration={0.9}>
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            background: theme.accent2,
            boxShadow: `0 0 18px ${theme.accent2}`,
          }}
        />
      </Pulse>
      LIVE DEMO
    </div>
  );
}

export default slide({
  title: 'Live demo: the Stage follows',
  transition: 'blur',
  notes:
    'Say the line on the slide, then do it: click into the app window. The Stage follows on its own; the room sees the app with no share picker. Show one or two real things, then click back into Slides and press right. The deck carries on exactly here.',
  render: () => (
    <>
      <Aurora colors={['#1d4fd8', '#ff7a45', '#0e7490']} opacity={0.5} />
      <GridLines perspective size={90} color="rgba(124,245,255,0.14)" />
      <Brand />
      <Mark>Stand by</Mark>
      <Frame align="center">
        <Live />
        <Title size={124} style={{ maxWidth: 1500 }}>
          <SplitText
            text="Watch: I click into the app,"
            effect="blur"
            delay={0.08}
          />
          <br />
          <SplitText
            text="the Stage follows."
            effect="blur"
            delay={0.28}
            style={{ color: '#7cf5ff' }}
          />
        </Title>
        <div
          style={{
            marginTop: 64,
            fontSize: 40,
            color: '#b7c0e0',
            fontFamily: '"Space Mono", monospace',
          }}
        >
          <Typewriter text="> switching to the app window" speed={30} />
        </div>
      </Frame>
    </>
  ),
});
