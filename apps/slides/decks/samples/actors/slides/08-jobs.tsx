import {
  Frame,
  Highlight,
  Reveal,
  Stagger,
  Title,
  slide,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Prompt } from '../parts.tsx';

const jobs = [
  {
    tag: 'Update',
    verb: 'decides',
    sign: '(message, snapshot) → snapshot',
    lines: ['Pure. No I/O, no clock.', 'Replays the same, every time.'],
    color: C.green,
  },
  {
    tag: 'Effect',
    verb: 'does',
    sign: 'Worker · Command · Layer',
    lines: [
      'Runs in nested Scopes.',
      'Only the work a Message changed restarts.',
    ],
    color: C.blue,
  },
  {
    tag: 'React',
    verb: 'draws',
    sign: 'useChild(...) · send(...)',
    lines: [
      'Reads the Snapshot, sends Messages.',
      'Holds no state worth keeping.',
    ],
    color: C.amber,
  },
];

function Jobs() {
  const theme = useTheme();
  return (
    <Frame justify="start" style={{ paddingTop: 96 }}>
      <Prompt>06 · three jobs</Prompt>
      <Title size={76} style={{ marginTop: 18 }}>
        Each job has one home.
      </Title>
      <Stagger
        at={0}
        delay={0.15}
        gap={0.06}
        effect="rise"
        style={{
          marginTop: 72,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 40,
          width: '100%',
        }}
      >
        {jobs.map((job) => (
          <div
            key={job.tag}
            style={{
              height: 440,
              padding: '44px 44px',
              borderRadius: 22,
              background: C.panel,
              boxShadow: `inset 0 0 0 1.5px ${job.color}55, 0 40px 100px -50px ${job.color}66`,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                fontFamily: theme.mono,
                fontSize: 24,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: job.color,
              }}
            >
              {job.tag}
            </div>
            <div
              style={{
                fontFamily: theme.display,
                fontSize: 92,
                fontWeight: 600,
                letterSpacing: '-0.04em',
                marginTop: 14,
                lineHeight: 1,
              }}
            >
              {job.verb}
            </div>
            <div
              style={{
                fontFamily: theme.mono,
                fontSize: 23,
                color: job.color,
                marginTop: 30,
                opacity: 0.9,
              }}
            >
              {job.sign}
            </div>
            <div
              style={{
                marginTop: 'auto',
                display: 'grid',
                gap: 10,
                fontSize: 30,
                color: C.muted,
                lineHeight: 1.3,
              }}
            >
              {job.lines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </div>
          </div>
        ))}
      </Stagger>
      <Reveal
        at={1}
        style={{ marginTop: 56, fontSize: 44, alignSelf: 'center' }}
      >
        React{' '}
        <Highlight at={1} color={C.amber}>
          only draws.
        </Highlight>{' '}
        That is the whole trick.
      </Reveal>
    </Frame>
  );
}

export default slide({
  title: 'Update decides, Effect does, React draws',
  notes:
    'Three jobs, three homes. Update decides. It is a pure function from one Snapshot to the next, so it replays the same every time. Effect does: Workers, Commands and the Layers a State provides, each in nested Scopes, and only the work a Message changed is stopped or started. React draws: it reads the Snapshot and sends Messages, nothing more. Press: React only draws. No logic in useEffect, no state that matters inside a component.',
  steps: 1,
  transition: 'slide',
  render: () => (
    <>
      <Backdrop x="50%" y="100%" glow={0.12} />
      <Jobs />
    </>
  ),
});
