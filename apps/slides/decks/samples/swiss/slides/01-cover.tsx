import { Enter, SplitText, slide, useTheme } from '@slides/kit';
import { Folio, grotesk, red } from '../parts.tsx';

function Cover() {
  const theme = useTheme();
  return (
    <>
      <Folio />
      <div style={{ position: 'absolute', left: 96, bottom: 110, width: 960 }}>
        <h1
          style={{
            fontFamily: grotesk,
            fontWeight: 800,
            fontStretch: '75%',
            fontSize: 190,
            lineHeight: 0.84,
            letterSpacing: '-0.045em',
            margin: 0,
          }}
        >
          <SplitText text="Twelve rules" effect="rise" />
          <br />
          <span style={{ color: red }}>
            <SplitText text="for a slide." effect="rise" delay={0.12} />
          </span>
        </h1>
        <Enter delay={0.3}>
          <p
            style={{
              marginTop: 40,
              paddingTop: 24,
              borderTop: `2px solid ${theme.foreground}`,
              fontSize: 34,
              color: theme.muted,
              maxWidth: 760,
            }}
          >
            Seven of them, on one camera move. The kit follows the rest so you
            do not have to.
          </p>
        </Enter>
      </div>
    </>
  );
}

export default slide({
  title: 'Cover: Twelve rules for a slide',
  notes:
    'A Swiss poster, but the numeral is made of dots and it is three-dimensional; move the pointer and a red lens pushes through it. "These are the rules the Slides kit is built on. I will show seven; the kit enforces the rest." Press on: the camera swings round the 12.',
  shot: {
    form: 'twelve',
    camera: [3, 1, 12],
    target: [-4.4, 0.4, 0],
    slabs: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.15, 0.1, 0.05],
  },
  render: () => <Cover />,
});
