import {
  AnimatePresence,
  Code,
  Layer,
  motion,
  slide,
  useStep,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Prompt } from '../parts.tsx';

const code = `
export const AuthLive = Auth.build({
  init: () => ({ state: { _tag: 'Checking' } }),
  states: {
    Checking: {
      workers: { check: { run: (self) => Effect.gen(function* () {
        const user = yield* (yield* Server).checkSession;
        yield* self.send({ _tag: 'CheckedSession', user });
      }) } },
      on: { CheckedSession: ({ user }) => ({ state: user
        ? { _tag: 'Authenticated', user } : { _tag: 'Anonymous' } }) },
    },
    Anonymous: {
      children: { login: Actor.child(LoginLive, { emits: {
        SignedIn: ({ user }) => ({ _tag: 'LoggedIn', user }) } }) },
      on: { LoggedIn: ({ user }) => ({ state: { _tag: 'Authenticated', user } }) },
    },
    Authenticated: {
      children: { todos: Actor.child(TodosLive) },
      provides: { capabilities: [Session], layer: sessionOf },
      on: { LoggedOut: () => ({ state: { _tag: 'Anonymous' } }) },
    },
  },
});
`;

const walk: ReadonlyArray<{ tag: string; head: string; body: string }> = [
  {
    tag: 'AuthLive',
    head: 'One build, every State.',
    body: 'The machine from two slides ago, as code. Each State’s block holds what lives while it lasts.',
  },
  {
    tag: 'init',
    head: 'Where it starts.',
    body: 'init gives the first State. Update and init never see a Capability: they stay pure.',
  },
  {
    tag: 'Checking',
    head: 'A Worker, scoped to a State.',
    body: 'check runs while Checking lasts. Its answer comes back the only way anything does: as a Message.',
  },
  {
    tag: 'Anonymous',
    head: 'A Child that exists here only.',
    body: 'login lives while Anonymous lasts. What it Emits, Auth hears as its own LoggedIn.',
  },
  {
    tag: 'Authenticated',
    head: 'Provide, then let go.',
    body: 'Session reaches every Actor below. LoggedOut leaves the State, and its Children, Workers and Layer stop.',
  },
];

function Walk() {
  const step = useStep();
  const theme = useTheme();
  const now = walk[step]!;
  return (
    <Layer>
      <Code
        code={code}
        lang="ts"
        size={21}
        highlight={[
          [],
          [2],
          [4, 5, 6, 7, 8, 9, 10, 11],
          [12, 13, 14, 15, 16],
          [17, 18, 19, 20, 21],
        ]}
        style={{
          position: 'absolute',
          left: 90,
          top: 100,
          width: 1220,
          padding: '34px 40px',
          background: 'rgba(5,10,8,0.92)',
          boxShadow:
            'inset 0 0 0 1.5px rgba(93,242,164,0.22), 0 40px 100px -40px rgba(0,0,0,0.9)',
        }}
      />
      <div style={{ position: 'absolute', left: 1380, top: 110, width: 440 }}>
        <Prompt>05 · the code</Prompt>
        <div style={{ marginTop: 40, display: 'flex', gap: 10 }}>
          {walk.map((each, index) => (
            <motion.div
              key={each.tag}
              initial={false}
              animate={{
                backgroundColor:
                  index === step ? C.green : 'rgba(93,242,164,0.18)',
                width: index === step ? 56 : 18,
              }}
              transition={{ duration: 0.28 }}
              style={{ height: 6, borderRadius: 3 }}
            />
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -16, filter: 'blur(8px)' }}
            transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            style={{ marginTop: 56 }}
          >
            <div
              style={{ fontFamily: theme.mono, fontSize: 28, color: C.green }}
            >
              {now.tag}
            </div>
            <div
              style={{
                fontFamily: theme.display,
                fontSize: 52,
                fontWeight: 600,
                letterSpacing: '-0.03em',
                lineHeight: 1.05,
                marginTop: 18,
              }}
            >
              {now.head}
            </div>
            <div
              style={{
                fontSize: 32,
                color: C.muted,
                lineHeight: 1.4,
                marginTop: 28,
              }}
            >
              {now.body}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </Layer>
  );
}

export default slide({
  title: 'The machine, as code',
  notes:
    'This is AuthLive, the build of the Auth Actor, trimmed from the README. Press: init, the first State. Press: Checking. A Worker is a named, scoped Effect; it runs while the State lasts, and it answers by sending a Message, never by setting state. Press: Anonymous. The login Child exists only in this block; its SignedIn Emit is turned into Auth’s own LoggedIn. Press: Authenticated provides Session to everything below it. One thing to notice: there is no unmount, no cleanup, no cancel token anywhere. Leaving a State stops what it held.',
  steps: 4,
  transition: 'rise',
  render: () => (
    <>
      <Backdrop x="88%" y="20%" glow={0.12} />
      <Walk />
    </>
  ),
});
