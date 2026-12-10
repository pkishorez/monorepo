import {
  AnimatePresence,
  Layer,
  Title,
  motion,
  slide,
  useStep,
} from '@slides/kit';
import { Backdrop, C, Node, Prompt, Wire, Wires } from '../parts.tsx';

const ROOT = { x: 960, y: 330 };
const MID = 560;
const LEAF = 790;
const kids = [
  { id: 'auth', label: 'Auth', x: 470 },
  { id: 'router', label: 'Router', x: 960 },
  { id: 'uploads', label: 'Uploads', x: 1450 },
];
const leaves = [
  { label: 'Login', x: 330, parent: 470, tag: 'login' },
  { label: 'Todos', x: 610, parent: 470, tag: 'todos' },
  { label: '/inbox', x: 860, parent: 960 },
  { label: '/settings', x: 1060, parent: 960 },
  { label: 'up#1', x: 1300, parent: 1450 },
  { label: 'up#2', x: 1450, parent: 1450 },
  { label: 'up#3', x: 1600, parent: 1450 },
];

const elbow = (x1: number, y1: number, x2: number, y2: number) => {
  const mid = (y1 + y2) / 2;
  return `M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}`;
};

const captions = [
  'Each box is an Actor: a small state machine of its own.',
  'Children are written like Workers: always, while a test holds, or one per key.',
  'Auth goes Authenticated: Login stops, Todos starts. A parent says what should be.',
];

function Tree() {
  const step = useStep();
  const signedIn = step >= 2;
  return (
    <Layer>
      <div style={{ position: 'absolute', left: 120, top: 96 }}>
        <Prompt>02 · the tree</Prompt>
        <Title size={76} style={{ marginTop: 18 }}>
          A tree of Actors
        </Title>
      </div>
      <Wires>
        {kids.map((kid, index) => (
          <Wire
            key={kid.id}
            d={elbow(ROOT.x, ROOT.y + 48, kid.x, MID - 46)}
            delay={0.1 + index * 0.04}
          />
        ))}
        {leaves.map((leaf, index) => (
          <Wire
            key={leaf.label}
            d={elbow(leaf.parent, MID + 46, leaf.x, LEAF - 38)}
            shown={step >= 1 && !(leaf.tag === 'login' && signedIn)}
            active={leaf.tag === 'todos' && signedIn}
            delay={index * 0.035}
          />
        ))}
      </Wires>
      <Node
        morph="app"
        x={ROOT.x}
        y={ROOT.y}
        w={280}
        h={96}
        label="App"
        size={36}
      />
      {kids.map((kid, index) =>
        kid.id === 'auth' ? (
          <Node
            key={kid.id}
            morph="auth"
            x={kid.x}
            y={MID}
            w={270}
            h={92}
            label={kid.label}
            size={34}
            active={step === 2}
          />
        ) : (
          <motion.div
            key={kid.id}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + index * 0.04, duration: 0.36 }}
          >
            <Node
              x={kid.x}
              y={MID}
              w={270}
              h={92}
              label={kid.label}
              size={34}
            />
          </motion.div>
        ),
      )}
      {leaves.map((leaf, index) => {
        const gone = leaf.tag === 'login' && signedIn;
        const waiting = leaf.tag === 'todos' && !signedIn;
        return (
          <motion.div
            key={leaf.label}
            initial={false}
            animate={{
              opacity: step >= 1 && !gone ? 1 : 0,
              scale: step >= 1 && !gone ? 1 : 0.85,
              filter: gone ? 'blur(6px)' : 'blur(0px)',
            }}
            transition={{
              duration: 0.36,
              delay: step >= 1 && !gone ? index * 0.035 : 0,
            }}
          >
            <Node
              x={leaf.x}
              y={LEAF}
              w={
                leaf.label.startsWith('up')
                  ? 132
                  : leaf.label.startsWith('/')
                    ? 184
                    : 200
              }
              h={76}
              label={leaf.label}
              size={26}
              dim={waiting}
              active={leaf.tag === 'todos' && signedIn}
              style={waiting ? { borderStyle: 'dashed' } : undefined}
            />
          </motion.div>
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: 120,
          right: 120,
          top: 905,
          height: 80,
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24 }}
            style={{ fontSize: 38, color: C.muted, textAlign: 'center' }}
          >
            {captions[step]}
          </motion.div>
        </AnimatePresence>
      </div>
    </Layer>
  );
}

export default slide({
  title: 'A tree of Actors',
  notes:
    'The box splits into a tree. Each box is an Actor: its own Model, its own States, its own Messages. Press: the grandchildren. Login and Todos sit under Auth, a Route per page under Router, and one upload Actor per key under Uploads, because Children are written the way Workers are: always, while a test holds, or one per key. Press again: Auth becomes Authenticated. Nobody calls unmount on Login. Auth just says Todos exists now, Login does not, and the runtime makes it so.',
  steps: 2,
  transition: 'fade',
  render: () => (
    <>
      <Backdrop x="50%" y="20%" glow={0.1} />
      <Tree />
    </>
  ),
});
