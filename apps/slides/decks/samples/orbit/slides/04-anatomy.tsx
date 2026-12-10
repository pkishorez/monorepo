import {
  Eyebrow,
  Frame,
  Morph,
  Reveal,
  Starfield,
  Title,
  slide,
  useTheme,
} from '@slides/kit';
import { Brand, Mark } from '../parts/chrome.tsx';
import { Planet } from '../parts/planet.tsx';

const parts = [
  {
    name: 'Stage',
    line: 'The one window the room sees. Share it once.',
    tone: 'accent',
  },
  {
    name: 'Control',
    line: 'Your notes, the next slide and the clock. Only you see it.',
    tone: 'muted',
  },
  {
    name: 'Live apps',
    line: 'Click into any app. The Stage follows, then comes back.',
    tone: 'accent2',
  },
] as const;

function Part({ index }: { readonly index: number }) {
  const theme = useTheme();
  const part = parts[index]!;
  const color =
    part.tone === 'accent'
      ? theme.accent
      : part.tone === 'accent2'
        ? theme.accent2
        : theme.foreground;
  return (
    <Reveal at={index + 1} effect="right" distance={80}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '28px 1fr',
          columnGap: 32,
          alignItems: 'start',
        }}
      >
        <div
          style={{
            width: 18,
            height: 18,
            borderRadius: 9,
            marginTop: 20,
            background: color,
            boxShadow: `0 0 24px ${color}`,
          }}
        />
        <div>
          <div
            style={{
              fontFamily: theme.display,
              fontSize: 46,
              fontWeight: 600,
              letterSpacing: '-0.01em',
            }}
          >
            {part.name}
          </div>
          <div
            style={{
              fontSize: 34,
              color: theme.muted,
              marginTop: 8,
              lineHeight: 1.3,
            }}
          >
            {part.line}
          </div>
        </div>
      </div>
    </Reveal>
  );
}

export default slide({
  title: 'How it works: Stage, Control, live apps',
  steps: 3,
  notes:
    'The planet moves aside: this is the system around it. Step 1, the Stage: the only window you share. Step 2, Control: your private window with notes, what comes next and the timer. Step 3, live apps: click into any app window and the Stage shows it live; come back and the deck carries on where you left it.',
  render: () => (
    <>
      <Starfield count={300} speed={0.18} color="#cfe9ff" />
      <Morph
        id="planet"
        style={{
          position: 'absolute',
          left: -180,
          top: 100,
          width: 980,
          height: 980,
        }}
      >
        <Planet />
      </Morph>
      <Brand />
      <Mark />
      <Frame style={{ paddingLeft: 820, paddingRight: 110, paddingTop: 150 }}>
        <Eyebrow>How it works</Eyebrow>
        <Title size={80}>Three windows, one story.</Title>
        <div style={{ display: 'grid', gap: 40, marginTop: 64 }}>
          <Part index={0} />
          <Part index={1} />
          <Part index={2} />
        </div>
      </Frame>
    </>
  ),
});
