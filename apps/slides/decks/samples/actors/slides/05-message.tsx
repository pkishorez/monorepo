import {
  AnimatePresence,
  Layer,
  Title,
  motion,
  slide,
  useStep,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Node, Pill, Prompt, Wire, Wires } from '../parts.tsx';

const Y = 540;
const VIEW = 360;
const ACTOR = 960;
const SNAP = 1560;

const send = `M560,${Y - 40} L760,${Y - 40}`;
const next = `M1160,${Y - 40} L1360,${Y - 40}`;
const sendPill = `M470,${Y - 40} L652,${Y - 40}`;
const nextPill = `M1100,${Y - 40} L1290,${Y - 40}`;
const draw = `M1560,${Y + 130} C1560,880 360,880 360,${Y + 130}`;

const rows = [
  { id: '5', text: 'book the room' },
  { id: '7', text: 'write the talk' },
  { id: '9', text: 'rehearse' },
];

function View({ done }: { done: boolean }) {
  const theme = useTheme();
  return (
    <div
      style={{
        display: 'grid',
        gap: 12,
        marginTop: 10,
        fontFamily: theme.font,
        fontSize: 26,
      }}
    >
      {rows.map((row) => {
        const checked = row.id === '5' || (row.id === '7' && done);
        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              color: checked ? C.muted : C.ink,
            }}
          >
            <motion.span
              initial={false}
              animate={{
                backgroundColor: checked ? C.green : 'rgba(0,0,0,0)',
                scale: row.id === '7' && done ? [1, 1.35, 1] : 1,
              }}
              transition={{ duration: 0.3 }}
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                border: `2px solid ${C.green}`,
                display: 'inline-block',
              }}
            />
            <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>
              {row.text}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Flow() {
  const step = useStep();
  const theme = useTheme();
  const version = step >= 2 ? 42 : 41;
  return (
    <Layer>
      <div style={{ position: 'absolute', left: 120, top: 96 }}>
        <Prompt>03 · one way in</Prompt>
        <Title size={76} style={{ marginTop: 18 }}>
          Messages are the only way in.
        </Title>
      </div>

      <Wires>
        <Wire d={send} arrow active={step === 1} />
        <Wire d={next} arrow active={step === 2} />
        <Wire d={draw} arrow dashed={step < 3} active={step === 3} />
      </Wires>

      <div
        style={{
          position: 'absolute',
          left: 560,
          width: 200,
          top: Y - 4,
          textAlign: 'center',
          fontFamily: theme.mono,
          fontSize: 22,
          color: C.muted,
        }}
      >
        send
      </div>
      <div
        style={{
          position: 'absolute',
          left: 1160,
          width: 200,
          top: Y - 4,
          textAlign: 'center',
          fontFamily: theme.mono,
          fontSize: 22,
          color: C.muted,
        }}
      >
        next
      </div>

      <Node
        x={VIEW}
        y={Y}
        w={400}
        h={260}
        kind="React · View"
        size={30}
        active={step === 3}
        style={{ justifyContent: 'flex-start', paddingTop: 34 }}
      >
        <View done={step >= 3} />
      </Node>

      <Node
        x={ACTOR}
        y={Y}
        w={400}
        h={260}
        kind="Actor · Todos"
        size={30}
        active={step === 2}
        style={{ justifyContent: 'flex-start', paddingTop: 34 }}
      >
        <div
          style={{
            marginTop: 18,
            fontSize: 26,
            color: C.muted,
            textAlign: 'center',
            lineHeight: 1.5,
          }}
        >
          on.Toggled(msg, model)
          <br />
          <span style={{ color: step >= 2 ? C.green : C.muted }}>
            → {'{ model: … }'}
          </span>
        </div>
      </Node>

      <div
        style={{
          position: 'absolute',
          left: SNAP - 200,
          top: Y - 130,
          width: 400,
          height: 260,
        }}
      >
        {[2, 1].map((depth) => (
          <div
            key={depth}
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translate(${depth * 14}px, ${depth * -14}px)`,
              borderRadius: 16,
              border: '1.5px solid rgba(93,242,164,0.16)',
              background: 'rgba(8,15,11,0.9)',
            }}
          />
        ))}
        <Node
          x={200}
          y={130}
          w={400}
          h={260}
          kind="Snapshot"
          size={30}
          active={step === 2}
        >
          <div
            style={{
              fontFamily: theme.mono,
              fontSize: 60,
              fontWeight: 700,
              height: 76,
              overflow: 'hidden',
              position: 'relative',
              width: 200,
              textAlign: 'center',
            }}
          >
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={version}
                initial={{ y: 70, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -70, opacity: 0 }}
                transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
              >
                #{version}
              </motion.div>
            </AnimatePresence>
          </div>
          <div style={{ fontSize: 22, color: C.muted }}>
            immutable · the whole app
          </div>
        </Node>
      </div>

      <Pill key={`send-${step}`} path={sendPill} go={step === 1}>
        Toggled · 7
      </Pill>
      <Pill
        key={`next-${step}`}
        path={nextPill}
        go={step === 2}
        color={C.green}
      >
        #42
      </Pill>

      <motion.div
        initial={false}
        animate={{
          opacity: step >= 3 ? 1 : 0.45,
          color: step >= 3 ? C.green : C.muted,
        }}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 860,
          textAlign: 'center',
          fontFamily: theme.mono,
          fontSize: 26,
        }}
      >
        React reads the Snapshot and draws it. Nothing else.
      </motion.div>

      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 950,
          textAlign: 'center',
          fontSize: 34,
          color: C.muted,
        }}
      >
        One mailbox. A Message is handled{' '}
        <span style={{ color: C.ink }}>before send returns.</span>
      </div>
    </Layer>
  );
}

export default slide({
  title: 'Messages are the only way in',
  notes:
    'Follow one click. The View sends a Message: Toggled, id 7. Press: it travels to the Todos Actor. Press: the Update is a pure function, model in, changed fields out, and the result is the next Snapshot, number 42. The old one is untouched. Press: React reads Snapshot 42 and draws it. React never owns this state, it only draws it. There is one mailbox, and a Message is handled before send returns, so there is no in-between state to render.',
  steps: 3,
  transition: 'slide',
  render: () => (
    <>
      <Backdrop x="50%" y="55%" glow={0.09} color={C.blue} />
      <Flow />
    </>
  ),
});
