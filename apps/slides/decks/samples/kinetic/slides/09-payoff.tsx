import {
  Counter,
  Morph,
  Noise,
  Reveal,
  SplitText,
  ease,
  motion,
  slide,
} from '@slides/kit';
import { Folio, ink, italic, mono, muted, red, serif } from '../style.tsx';

export default slide({
  title: 'Eleven becomes four',
  notes:
    'The number from the start comes back. Eleven hours. Press: strike it — the new week has about four hours of meetings, the two short ones plus the odd one-on-one. Press: seven hours back, per person, every week. For our team of eight that is fifty-six hours a week.',
  steps: 2,
  transition: 'blur',
  render: ({ step }) => (
    <>
      <Noise opacity={0.12} />
      <Folio section="VII. The return" page={9} />
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 175,
          ...mono,
          fontSize: 24,
          color: muted,
        }}
      >
        Status meetings, per person, per week
      </div>
      <div
        style={{
          position: 'absolute',
          left: 100,
          top: 220,
          display: 'flex',
          alignItems: 'baseline',
          gap: 90,
        }}
      >
        <div style={{ position: 'relative' }}>
          <motion.span
            style={{
              ...serif,
              fontSize: 440,
              fontWeight: 300,
              letterSpacing: '-0.06em',
              display: 'inline-block',
              lineHeight: 1,
            }}
            initial={false}
            animate={{
              color: step >= 1 ? muted : ink,
              opacity: step >= 1 ? 0.45 : 1,
            }}
            transition={{ duration: 0.3 }}
          >
            11
          </motion.span>
          <motion.div
            style={{
              position: 'absolute',
              left: -20,
              right: -20,
              top: '54%',
              height: 22,
              background: red,
              transformOrigin: '0% 50%',
              rotate: -8,
              borderRadius: 4,
            }}
            initial={false}
            animate={{ scaleX: step >= 1 ? 1 : 0 }}
            transition={{ duration: 0.36, ease: ease.out }}
          />
        </div>
        <Reveal
          at={1}
          effect="right"
          delay={0.15}
          style={{ display: 'flex', alignItems: 'baseline', gap: 28 }}
        >
          <Counter
            at={1}
            from={11}
            to={4}
            duration={0.9}
            style={{
              ...serif,
              fontSize: 440,
              fontWeight: 300,
              letterSpacing: '-0.06em',
              color: ink,
              lineHeight: 1,
            }}
          />
          <span style={{ ...italic, fontSize: 130, color: ink }}>hours</span>
        </Reveal>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 720,
          display: 'flex',
          alignItems: 'baseline',
          gap: 40,
        }}
      >
        {step >= 2 && (
          <Morph id="back" style={{ display: 'inline-block' }}>
            <span
              style={{
                ...italic,
                fontSize: 150,
                color: red,
                display: 'inline-block',
                paddingRight: 12,
              }}
            >
              <SplitText
                text="Seven hours back."
                effect="wave"
                by="char"
                gap={0.02}
                at={2}
              />
            </span>
          </Morph>
        )}
        <Reveal at={2} effect="fade" delay={0.35}>
          <span style={{ ...mono, fontSize: 24, color: ink }}>
            Every week · 56 h for the team
          </span>
        </Reveal>
      </div>
    </>
  ),
});
