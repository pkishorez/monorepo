import { Enter, Noise, SplitText, slide } from '@slides/kit';
import { Folio, ink, italic, mono, muted, red, serif } from '../style.tsx';

export default slide({
  title: 'Minutes and hours',
  notes:
    'Pause and let it read itself. The old office line: a meeting is where minutes are taken and hours are lost. Nobody knows who said it first — which is the point, everyone has felt it. Then move on to what it costs a whole team.',
  transition: 'blur',
  render: () => (
    <>
      <Noise opacity={0.12} />
      <Folio section="Interlude" page={5} />
      <Enter
        effect="zoom"
        style={{
          position: 'absolute',
          left: 70,
          top: 130,
          ...serif,
          fontSize: 900,
          lineHeight: 1,
          color: red,
          fontWeight: 600,
        }}
      >
        “
      </Enter>
      <div style={{ position: 'absolute', left: 300, right: 160, top: 390 }}>
        <div
          style={{
            ...italic,
            fontSize: 132,
            lineHeight: 1.02,
            color: ink,
            fontWeight: 340,
          }}
        >
          <SplitText
            text="A meeting is where minutes are taken"
            effect="blur"
            gap={0.05}
          />{' '}
          <span style={{ color: red }}>
            <SplitText
              text="and hours are lost."
              effect="blur"
              gap={0.06}
              delay={0.4}
            />
          </span>
        </div>
        <Enter
          effect="fade"
          delay={0.9}
          style={{
            marginTop: 64,
            display: 'flex',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <span style={{ width: 80, height: 2, background: ink }} />
          <span style={{ ...mono, color: muted }}>
            Office proverb, author unknown
          </span>
        </Enter>
      </div>
    </>
  ),
});
