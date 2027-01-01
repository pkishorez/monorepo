import { memo, useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  type MotionValue,
} from 'motion/react';
import { Schema } from 'effect';
import type {
  Marker,
  Point,
} from '../../../../plugins/audio-recorder/index.ts';
import type { Action } from '../../../pages/index.ts';
import { GLIDE, Tap } from './motion.ts';
import valley from './valley.svg';

const XY = { x: Schema.Number, y: Schema.Number };
const Stroke = Schema.Struct({
  kind: Schema.Literal('stroke'),
  points: Schema.Array(Schema.Struct({ ...XY, fraction: Schema.Number })),
});
const isStroke = Schema.is(Stroke);
const isPin = Schema.is(Schema.Struct(XY));
type Place = { x: number; y: number };
const pair = (p: Place) =>
  Math.round(p.x * 1000) + ' ' + Math.round(p.y * 1000);
const between = (a: Place, b: Place, n: number) => ({
  x: a.x + (b.x - a.x) * n,
  y: a.y + (b.y - a.y) * n,
});
function curve(points: readonly Place[]) {
  const [first, ...rest] = points;
  const last = points.at(-1);
  if (!first || !last) return '';
  const bends = rest
    .slice(0, -1)
    .map((p, i) => ` Q${pair(p)} ${pair(between(p, rest[i + 1]!, 0.5))}`);
  return `M${pair(first)}${bends.join('')} L${pair(last)}`;
}
type Draw = {
  pointer: number;
  key: string;
  started: number;
  points: Point[];
  bounds: DOMRect;
};
function sample(e: PointerEvent<HTMLDivElement>, draw: Draw): Point {
  const { left, top, width, height } = draw.bounds;
  return {
    x: Math.max(0, Math.min(1, (e.clientX - left) / width)),
    y: Math.max(0, Math.min(1, (e.clientY - top) / height)),
    elapsed: Math.max(0, e.timeStamp - draw.started),
  };
}
function drawn(marker: Marker, points: typeof Stroke.Type.points, at: number) {
  const long = Math.max(1, (marker.endMs ?? marker.atMs) - marker.atMs);
  const fraction = (at - marker.atMs) / long;
  if (fraction >= 1) return curve(points);
  const next = points.findIndex((p) => p.fraction > fraction);
  const from = points[next - 1];
  const to = points[next];
  if (!from || !to) return '';
  const part = (fraction - from.fraction) / (to.fraction - from.fraction);
  return curve([...points.slice(0, next), between(from, to, part)]);
}
const Trace = memo(function Trace({
  marker,
  points,
  time,
  replaying,
  focus,
}: {
  marker: Marker;
  points: typeof Stroke.Type.points;
  time: MotionValue<number>;
  replaying: boolean;
  focus: boolean;
}) {
  const under = useRef<SVGPathElement>(null);
  const over = useRef<SVGPathElement>(null);
  const draw = (at: number) => {
    const d = drawn(marker, points, at);
    under.current?.setAttribute('d', d);
    over.current?.setAttribute('d', d);
  };
  useEffect(() => draw(replaying ? time.get() : Infinity));
  useMotionValueEvent(time, 'change', (at) => {
    if (replaying) draw(at);
  });
  return (
    <motion.g
      initial={false}
      animate={{ opacity: focus ? 1 : 0.4 }}
      transition={GLIDE}
    >
      <path
        ref={under}
        stroke="#59371a"
        strokeOpacity={0.6}
        strokeWidth={6}
        vectorEffect="non-scaling-stroke"
      />
      <path
        ref={over}
        stroke="#ffcf62"
        strokeWidth={3.5}
        vectorEffect="non-scaling-stroke"
      />
    </motion.g>
  );
});
function useReached(time: MotionValue<number>, ms: number) {
  const [reached, setReached] = useState(() => time.get() >= ms);
  useMotionValueEvent(time, 'change', (at) => setReached(at >= ms));
  return reached;
}
function Pin({
  marker,
  place,
  number,
  time,
  replaying,
  focus,
  select,
}: {
  marker: Marker;
  place: Place;
  number: number;
  time: MotionValue<number>;
  replaying: boolean;
  focus: boolean;
  select: (marker: Marker) => void;
}) {
  const reached = useReached(time, marker.atMs);
  return (
    <AnimatePresence>
      {(!replaying || reached) && (
        <Tap
          haptic="light"
          className="absolute -mt-5.5 -ml-5.5 grid size-11 place-items-center rounded-full [--press-weight:2]"
          style={{ left: place.x * 100 + '%', top: place.y * 100 + '%' }}
          initial={{ opacity: 0, transform: 'scale(0.6)' }}
          animate={{ opacity: 1, transform: 'scale(1)' }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ ...GLIDE, bounce: 0.35 }}
          onClick={() => select(marker)}
          aria-label={marker.label}
        >
          <span
            className={`grid size-7 place-items-center rounded-full border-2 border-white bg-amber-200 text-xs font-semibold text-amber-950 shadow-md ring-white/40 transition-shadow ${focus ? 'ring-4' : 'ring-0'}`}
          >
            {number}
          </span>
        </Tap>
      )}
    </AnimatePresence>
  );
}
export const Landscape = memo(function Landscape({
  markers,
  recording,
  time,
  replaying,
  selected,
  act,
  select,
  preview,
}: {
  markers: readonly Marker[];
  recording: boolean;
  time: MotionValue<number>;
  replaying: boolean;
  selected: string | null;
  act: (action: typeof Action.Type) => void;
  select: (marker: Marker) => void;
  preview: (drawing: boolean) => void;
}) {
  const pen = useRef<Draw | null>(null);
  const line = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (!pen.current) line.current?.removeAttribute('d');
  }, [markers.length, recording]);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!recording || pen.current || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const draw: Draw = {
      pointer: e.pointerId,
      key: crypto.randomUUID(),
      started: e.timeStamp,
      points: [],
      bounds: e.currentTarget.getBoundingClientRect(),
    };
    const first = sample(e, draw);
    draw.points.push(first);
    pen.current = draw;
    line.current?.setAttribute('d', 'M' + pair(first) + 'l.1 .1');
    preview(true);
    act({
      type: 'begin',
      key: draw.key,
      label: 'Mark ' + (markers.length + 1),
    });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const draw = pen.current;
    if (!draw || draw.pointer !== e.pointerId) return;
    const p = sample(e, draw),
      prev = draw.points.at(-1)!;
    if (
      Math.hypot(
        (prev.x - p.x) * draw.bounds.width,
        (prev.y - p.y) * draw.bounds.height,
      ) < (draw.points.length === 1 ? 4 : 1.5)
    )
      return;
    draw.points.push(p);
    line.current?.setAttribute('d', curve(draw.points));
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    const draw = pen.current;
    if (!draw || draw.pointer !== e.pointerId) return;
    pen.current = null;
    act({
      type: 'end',
      key: draw.key,
      points: draw.points,
      elapsed: Math.max(1, e.timeStamp - draw.started),
    });
    preview(false);
  };
  return (
    <div className="relative isolate select-none">
      <div
        className={`relative h-36 overflow-hidden rounded-2xl sm:h-48 ${recording ? 'touch-none cursor-crosshair' : ''}`}
        onPointerDown={down}
        onPointerMove={move}
        onLostPointerCapture={end}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <img
          draggable={false}
          src={valley}
          alt="A river winding through a mountain valley"
          className="pointer-events-none absolute inset-0 size-full"
        />
        <svg
          className="pointer-events-none absolute inset-0 size-full"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          {markers.map((m) =>
            isStroke(m.metadata) ? (
              <Trace
                key={m.id}
                marker={m}
                points={m.metadata.points}
                time={time}
                replaying={replaying}
                focus={!selected || selected === m.id}
              />
            ) : null,
          )}
          <path
            ref={line}
            stroke="#ffcf62"
            strokeWidth={4}
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 1px 1px #43280b)' }}
          />
        </svg>
      </div>
      {markers.map((m, i) =>
        isPin(m.metadata) ? (
          <Pin
            key={m.id}
            marker={m}
            place={m.metadata}
            number={i + 1}
            time={time}
            replaying={replaying}
            focus={selected === m.id}
            select={select}
          />
        ) : null,
      )}
    </div>
  );
});
