import {
  AnimatePresence,
  Layer,
  Title,
  motion,
  slide,
  useStep,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Prompt, Wire, Wires } from '../parts.tsx';

const MAIN = 500;
const BRANCH = 740;
const xs = [240, 470, 700, 930, 1160];

interface Point {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly entry: string;
  readonly snapshot: ReadonlyArray<string>;
}

const main: ReadonlyArray<Point> = [
  {
    id: 38,
    x: xs[0]!,
    y: MAIN,
    entry: 'init',
    snapshot: ["auth: 'Checking'", 'todos: —'],
  },
  {
    id: 39,
    x: xs[1]!,
    y: MAIN,
    entry: 'CheckedSession',
    snapshot: ["auth: 'Anonymous'", 'todos: —'],
  },
  {
    id: 40,
    x: xs[2]!,
    y: MAIN,
    entry: 'LoggedIn',
    snapshot: ["auth: 'Authenticated'", 'todos: [5, 7, 9]', 'done: [5]'],
  },
  {
    id: 41,
    x: xs[3]!,
    y: MAIN,
    entry: 'Added',
    snapshot: ["auth: 'Authenticated'", 'todos: [5, 7, 9, 11]', 'done: [5]'],
  },
  {
    id: 42,
    x: xs[4]!,
    y: MAIN,
    entry: 'Toggled 7',
    snapshot: ["auth: 'Authenticated'", 'todos: [5, 7, 9, 11]', 'done: [5, 7]'],
  },
];
const branch: Point = {
  id: 43,
  x: xs[3]!,
  y: BRANCH,
  entry: 'Toggled 9',
  snapshot: ["auth: 'Authenticated'", 'todos: [5, 7, 9]', 'done: [5, 9]'],
};

const captions = [
  <>
    <code>Snapshot.next(snapshot, entry)</code> is pure. The History keeps every
    entry.
  </>,
  <>Looking back is reading a Snapshot. The Runtime just follows it.</>,
  <>The next Message grows a new Branch. Nothing is lost.</>,
];

function Dot({
  point,
  head,
  dim,
  show = true,
}: {
  point: Point;
  head: boolean;
  dim: boolean;
  show?: boolean;
}) {
  const theme = useTheme();
  return (
    <motion.div
      initial={false}
      animate={{ opacity: show ? (dim ? 0.3 : 1) : 0, scale: show ? 1 : 0.4 }}
      transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
      style={{
        position: 'absolute',
        left: point.x - 60,
        top: point.y - 60,
        width: 120,
        height: 120,
      }}
    >
      <motion.div
        initial={false}
        animate={{
          backgroundColor: head ? C.green : 'rgba(8,15,11,1)',
          color: head ? '#04110a' : C.ink,
          boxShadow: head
            ? '0 0 0 2px #5df2a4, 0 0 60px 0px rgba(93,242,164,0.6)'
            : '0 0 0 2px rgba(93,242,164,0.45), 0 0 60px 0px rgba(93,242,164,0)',
        }}
        style={{
          width: 120,
          height: 120,
          borderRadius: 999,
          display: 'grid',
          placeItems: 'center',
          fontFamily: theme.mono,
          fontSize: 30,
          fontWeight: 700,
        }}
      >
        #{point.id}
      </motion.div>
      <div
        style={{
          position: 'absolute',
          top: 136,
          left: -60,
          right: -60,
          textAlign: 'center',
          fontFamily: theme.mono,
          fontSize: 21,
          color: C.muted,
          whiteSpace: 'nowrap',
        }}
      >
        {point.entry}
      </div>
    </motion.div>
  );
}

function History() {
  const step = useStep();
  const theme = useTheme();
  const head = step === 0 ? main[4]! : step === 1 ? main[2]! : branch;
  const after = (point: Point) => step >= 1 && point.id > 40;
  return (
    <Layer>
      <div style={{ position: 'absolute', left: 120, top: 96 }}>
        <Prompt>04 · one Snapshot</Prompt>
        <Title size={76} style={{ marginTop: 18 }}>
          The app is a value. So is its past.
        </Title>
      </div>

      <Wires>
        {main.slice(1).map((point, index) => (
          <Wire
            key={point.id}
            d={`M${main[index]!.x + 62},${MAIN} L${point.x - 62},${MAIN}`}
            color={after(point) ? 'rgba(93,242,164,0.14)' : undefined}
          />
        ))}
        <Wire
          d={`M${xs[2]! + 52},${MAIN + 30} C${xs[2]! + 100},${MAIN + 150} ${xs[2]! + 100},${BRANCH} ${xs[3]! - 62},${BRANCH}`}
          shown={step >= 2}
          active={step >= 2}
        />
      </Wires>

      {main.map((point) => (
        <Dot
          key={point.id}
          point={point}
          head={head.id === point.id}
          dim={after(point)}
        />
      ))}
      <Dot
        point={branch}
        head={head.id === branch.id}
        dim={false}
        show={step >= 2}
      />

      <motion.div
        initial={false}
        animate={{ left: head.x - 60, top: head.y - 120 }}
        transition={{ type: 'spring', visualDuration: 0.45, bounce: 0.1 }}
        style={{
          position: 'absolute',
          width: 120,
          textAlign: 'center',
          fontFamily: theme.mono,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: '0.16em',
          color: C.green,
        }}
      >
        HEAD ▾
      </motion.div>

      <div
        style={{
          position: 'absolute',
          left: 1340,
          top: 330,
          width: 460,
          padding: '30px 34px',
          borderRadius: 18,
          background: C.panel,
          boxShadow: 'inset 0 0 0 1.5px rgba(93,242,164,0.3)',
          fontFamily: theme.mono,
        }}
      >
        <div
          style={{
            fontSize: 20,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: C.muted,
          }}
        >
          Snapshot at HEAD
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={head.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            style={{ marginTop: 18, fontSize: 25, lineHeight: 1.7 }}
          >
            <div style={{ color: C.green }}>
              #{head.id} {'{'}
            </div>
            {head.snapshot.map((line) => (
              <div key={line} style={{ paddingLeft: 28 }}>
                {line}
              </div>
            ))}
            <div style={{ color: C.green }}>{'}'}</div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 120,
          right: 120,
          top: 930,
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
  title: 'One Snapshot, and its History',
  notes:
    'Because the whole app is one immutable Snapshot, and handling a Message is a pure function from one Snapshot to the next, the past is just data. The History is a starting Snapshot plus the entries played after it, a tree like git commits. Press: going back is moving the Head and handing the Runtime the Snapshot there; the Runtime follows it, stopping and starting only the work that differs. Press: the next Message grows a new Branch, and the old one is still there. The same History is how an app is saved, drawn on a server, and kept across a hot reload.',
  steps: 2,
  transition: 'flip',
  render: () => (
    <>
      <Backdrop x="40%" y="55%" glow={0.1} />
      <History />
    </>
  ),
});
