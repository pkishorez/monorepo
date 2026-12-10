import {
  Eyebrow,
  Frame,
  Reveal,
  SplitText,
  Starfield,
  Title,
  motion,
  slide,
  useStep,
  useTheme,
} from '@slides/kit';
import { Brand, Mark } from '../parts/chrome.tsx';

const beats = [
  { verb: 'Stop sharing', what: 'the deck', time: '00:00' },
  { verb: 'Share', what: 'the app window. Wait.', time: '00:14' },
  { verb: 'Stop. Share', what: 'the deck again.', time: '00:31' },
];

function Beat({ index }: { readonly index: number }) {
  const theme = useTheme();
  const step = useStep();
  const beat = beats[index]!;
  const faded = step === 3 && index < 2;
  return (
    <Reveal at={index + 1} effect="left" distance={60}>
      <motion.div
        animate={{ opacity: faded ? 0.35 : 1 }}
        transition={{ duration: 0.3 }}
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 40,
          fontSize: 56,
          lineHeight: 1.15,
        }}
      >
        <span
          style={{
            fontFamily: theme.mono,
            fontSize: 24,
            color: theme.accent2,
            letterSpacing: '0.12em',
            width: 120,
          }}
        >
          {beat.time}
        </span>
        <span>
          <span style={{ color: theme.foreground, fontWeight: 600 }}>
            {beat.verb}
          </span>{' '}
          <span style={{ color: theme.muted }}>{beat.what}</span>
        </span>
      </motion.div>
    </Reveal>
  );
}

export default slide({
  title: 'The problem: the demo shuffle',
  steps: 3,
  transition: 'blur',
  notes:
    "Everyone has lived this. Step 1: you stop sharing the deck. Step 2: you share the app, and the room waits while the picker loads. Step 3: you stop again and go back to the deck. Each switch breaks the story and costs the room's attention. Pause on the last line.",
  render: () => (
    <>
      <Starfield count={160} speed={0.12} color="#8fa3d9" />
      <Brand />
      <Mark />
      <Frame style={{ paddingLeft: 200 }}>
        <Eyebrow>The demo shuffle</Eyebrow>
        <Title size={112} style={{ maxWidth: 1400 }}>
          <SplitText text="Every demo breaks the spell." effect="blur" />
        </Title>
        <div style={{ display: 'grid', gap: 30, marginTop: 84 }}>
          <Beat index={0} />
          <Beat index={1} />
          <Beat index={2} />
        </div>
      </Frame>
    </>
  ),
});
