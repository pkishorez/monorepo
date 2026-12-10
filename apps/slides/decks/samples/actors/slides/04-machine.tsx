import {
  AnimatePresence,
  Layer,
  Title,
  motion,
  slide,
  useStep,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Node, Pill, Wire, Wires } from '../parts.tsx';

type State = 'Checking' | 'Anonymous' | 'Authenticated';

const at: Record<State, { x: number; y: number }> = {
  Checking: { x: 330, y: 640 },
  Anonymous: { x: 890, y: 420 },
  Authenticated: { x: 890, y: 860 },
};

const edges = {
  none: 'M480,615 C590,615 620,425 735,425',
  user: 'M480,665 C590,665 620,855 735,855',
  in: 'M850,475 L850,805',
  out: 'M930,805 L930,475',
};

const story: ReadonlyArray<{
  state: State;
  edge?: keyof typeof edges;
  message: string;
  alive: ReadonlyArray<[string, string]>;
}> = [
  {
    state: 'Checking',
    message: 'init()',
    alive: [
      ['worker', 'check'],
      ['requires', 'Server'],
    ],
  },
  {
    state: 'Anonymous',
    edge: 'none',
    message: "{ _tag: 'CheckedSession' }",
    alive: [['child', 'login']],
  },
  {
    state: 'Authenticated',
    edge: 'in',
    message: "{ _tag: 'LoggedIn', user: 'ada' }",
    alive: [
      ['child', 'todos'],
      ['provides', 'Session'],
    ],
  },
  {
    state: 'Anonymous',
    edge: 'out',
    message: "{ _tag: 'LoggedOut' }",
    alive: [['child', 'login']],
  },
];

function Label({
  x,
  y,
  children,
  lit,
  align = 'left',
}: {
  x: number;
  y: number;
  children: string;
  lit: boolean;
  align?: 'left' | 'right';
}) {
  const theme = useTheme();
  return (
    <motion.div
      initial={false}
      animate={{ color: lit ? C.green : C.muted, opacity: lit ? 1 : 0.75 }}
      style={{
        position: 'absolute',
        top: y,
        fontFamily: theme.mono,
        fontSize: 22,
        whiteSpace: 'nowrap',
        ...(align === 'left' ? { left: x } : { right: 1920 - x }),
      }}
    >
      {children}
    </motion.div>
  );
}

function Machine() {
  const step = useStep();
  const theme = useTheme();
  const now = story[step]!;
  return (
    <Layer>
      <Node
        morph="auth"
        x={230}
        y={150}
        w={220}
        h={92}
        label="Auth"
        size={40}
        active
      />
      <Title size={76} style={{ position: 'absolute', left: 370, top: 110 }}>
        is a state machine.
      </Title>

      <Wires>
        {(Object.keys(edges) as Array<keyof typeof edges>).map((key) => (
          <Wire key={key} d={edges[key]} arrow active={now.edge === key} />
        ))}
      </Wires>
      <Label x={190} y={470} lit={now.edge === 'none'}>
        CheckedSession · no user
      </Label>
      <Label x={190} y={786} lit={false}>
        CheckedSession · user
      </Label>
      <Label x={830} y={624} lit={now.edge === 'in'} align="right">
        LoggedIn ↓
      </Label>
      <Label x={952} y={624} lit={now.edge === 'out'}>
        ↑ LoggedOut
      </Label>

      {(Object.keys(at) as State[]).map((name) => (
        <Node
          key={name}
          x={at[name].x}
          y={at[name].y}
          w={300}
          h={110}
          label={name}
          size={32}
          active={now.state === name}
          dim={now.state === name ? false : 0.5}
        />
      ))}

      {now.edge && (
        <Pill key={step} path={edges[now.edge]} fade duration={0.75}>
          msg
        </Pill>
      )}

      <div style={{ position: 'absolute', left: 1200, top: 330, width: 620 }}>
        <div
          style={{
            fontFamily: theme.mono,
            fontSize: 22,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: C.muted,
          }}
        >
          Message
        </div>
        <div style={{ height: 96, marginTop: 14 }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.22 }}
              style={{
                fontFamily: theme.mono,
                fontSize: 25,
                color: C.blue,
                padding: '22px 26px',
                display: 'inline-block',
                borderRadius: 14,
                background: 'rgba(90,184,255,0.08)',
                boxShadow: 'inset 0 0 0 1px rgba(90,184,255,0.35)',
                whiteSpace: 'nowrap',
              }}
            >
              {now.message}
            </motion.div>
          </AnimatePresence>
        </div>

        <div
          style={{
            fontFamily: theme.mono,
            fontSize: 22,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: C.muted,
            marginTop: 64,
          }}
        >
          Alive in <span style={{ color: C.green }}>{now.state}</span>
        </div>
        <div
          style={{
            marginTop: 18,
            display: 'grid',
            gap: 14,
            minHeight: 120,
            alignContent: 'start',
          }}
        >
          <AnimatePresence mode="popLayout">
            {now.alive.map(([kind, name]) => (
              <motion.div
                key={`${step}-${name}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, filter: 'blur(6px)' }}
                transition={{ duration: 0.28 }}
                style={{
                  fontFamily: theme.mono,
                  fontSize: 32,
                  display: 'flex',
                  gap: 20,
                  alignItems: 'baseline',
                }}
              >
                <span style={{ fontSize: 22, color: C.muted, width: 130 }}>
                  {kind}
                </span>
                <span>{name}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div
          style={{
            marginTop: 56,
            fontSize: 34,
            color: C.muted,
            lineHeight: 1.35,
          }}
        >
          Leaving a State <span style={{ color: C.ink }}>stops all of it.</span>
        </div>
      </div>
    </Layer>
  );
}

export default slide({
  title: 'Auth is a state machine',
  notes:
    'Zoom into one Actor: Auth, from the README. Three States. It starts Checking, and while it is Checking a Worker called check runs. Press: the Worker sends CheckedSession with no user, so Auth goes Anonymous, and the login Child exists. Press: Login emits SignedIn, which Auth hears as its own LoggedIn Message, and it goes Authenticated: Todos exists, Session is provided. Press: LoggedOut, back to Anonymous. Messages are the only way it changes. Leaving a State stops its Children, its Workers and its Capabilities.',
  steps: 3,
  transition: 'fade',
  render: () => (
    <>
      <Backdrop x="30%" y="60%" glow={0.1} />
      <Machine />
    </>
  ),
});
