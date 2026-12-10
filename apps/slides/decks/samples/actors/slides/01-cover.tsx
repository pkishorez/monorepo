import { Enter, Frame, SplitText, Title, Typewriter, slide } from '@slides/kit';
import { Backdrop, C, Prompt } from '../parts.tsx';

export default slide({
  title: 'Actors, not components',
  notes:
    'Hello. This talk is about Kabuki, and one idea: an app is not a pile of components holding state, it is a tree of Actors. Small state machines, driven by Messages, one immutable Snapshot for the whole app, Effect doing the work, and React only drawing. Twenty minutes, one live demo at the end.',
  transition: 'fade',
  render: () => (
    <>
      <Backdrop floor x="50%" y="108%" glow={0.22} />
      <Frame justify="center">
        <Enter effect="fade">
          <Prompt>kabuki --explain</Prompt>
        </Enter>
        <Title
          size={168}
          style={{ marginTop: 48, fontWeight: 600, letterSpacing: '-0.045em' }}
        >
          <SplitText text="Actors," effect="blur" />
          <br />
          <SplitText
            text="not components."
            effect="blur"
            delay={0.12}
            style={{ color: C.green }}
          />
        </Title>
        <Enter
          delay={0.4}
          style={{
            marginTop: 64,
            fontSize: 40,
            color: C.muted,
            fontFamily: '"JetBrains Mono", monospace',
          }}
        >
          <span style={{ color: C.blue }}>&gt; </span>
          <Typewriter
            text="an app as one tree of small state machines"
            speed={24}
          />
        </Enter>
      </Frame>
    </>
  ),
});
