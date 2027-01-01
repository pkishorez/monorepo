import {
  animate,
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { memo, useEffect, useRef, useState } from 'react';
import type { Mark, Word } from '@kestack/plugin-voice';
import { clock } from './clock.ts';
import { matched, type Shown, type Transcript } from './match.ts';
import { ARRIVE, GLIDE, Tap } from './motion.ts';

const MOVING = 48;
const overlaps = (word: Word, span: { atMs: number; endMs: number }) =>
  word.atMs < span.endMs && word.endMs > span.atMs;
type Tone = 'draft' | 'ahead' | 'now' | 'past' | 'plain';
const TONES: Record<Tone, string> = {
  draft: 'text-foreground/45 transition-colors duration-300',
  ahead: 'text-foreground/40 transition-colors duration-200',
  now: 'bg-clip-text text-transparent',
  past: 'text-foreground',
  plain: 'text-foreground transition-colors duration-500',
};

function Now({ word, time }: { word: Shown; time: MotionValue<number> }) {
  const edge = useTransform(
    time,
    [word.atMs, Math.max(word.endMs, word.atMs + 60)],
    [0, 125],
  );
  const start = useTransform(edge, (e) => e - 25);
  const backgroundImage = useMotionTemplate`linear-gradient(90deg, var(--color-foreground) ${start}%, color-mix(in oklab, var(--color-foreground) 40%, transparent) ${edge}%)`;
  return (
    <motion.span className={TONES.now} style={{ backgroundImage }}>
      {word.text}
    </motion.span>
  );
}

const Said = memo(function Said({
  word,
  tone,
  time,
  arrives,
  lit,
  ends,
  sweep,
  pin,
  moves,
  live,
  seek,
}: {
  word: Shown;
  tone: Tone;
  time: MotionValue<number>;
  arrives: boolean;
  lit: boolean;
  ends: boolean;
  sweep: number;
  pin: boolean;
  moves: Transcript | null;
  live: boolean;
  seek: (at: number) => void;
}) {
  const [bornLit] = useState(lit);
  const arrival = word.turn * 0.045;
  return (
    <Tap
      haptic="light"
      data-word={word.id}
      layout={moves ? 'position' : false}
      layoutDependency={moves}
      transition={{ layout: GLIDE }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      className="relative isolate mr-[.26em] inline-block rounded-[.16em] [--press-weight:2] disabled:pointer-events-none disabled:opacity-100"
      title={clock(word.atMs) + ' – ' + clock(word.endMs)}
      disabled={live}
      onClick={() => seek(word.atMs)}
    >
      <AnimatePresence>
        {lit && (
          <motion.span
            aria-hidden
            initial={{ transform: 'scaleX(0)' }}
            animate={{ transform: 'scaleX(1)' }}
            exit={{ opacity: 0, transition: { duration: 0.16 } }}
            transition={{
              ...GLIDE,
              delay: bornLit ? arrival + 0.06 : sweep * 0.035,
            }}
            className={`absolute inset-y-[.12em] -z-10 origin-left bg-[color-mix(in_oklab,var(--color-amber-400)_26%,var(--color-background))] -left-[.18em] rounded-[.16em] ${ends ? '-right-[.18em]' : '-right-[.42em]'}`}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {pin && (
          <motion.span
            aria-hidden
            initial={{ opacity: 0, transform: 'scaleY(0.5)' }}
            animate={{ opacity: 1, transform: 'scaleY(1)' }}
            exit={{ opacity: 0 }}
            transition={{ ...GLIDE, delay: arrives ? arrival : 0 }}
            className="absolute inset-y-[.3em] -left-[.18em] w-[.1em] rounded-full bg-amber-500"
          />
        )}
      </AnimatePresence>
      <AnimatePresence mode="popLayout" initial={arrives}>
        <motion.span
          key={word.spelling}
          {...ARRIVE}
          transition={{ ...GLIDE, delay: arrival }}
          className="inline-block"
        >
          {tone === 'now' ? (
            <Now word={word} time={time} />
          ) : (
            <span
              className={TONES[tone]}
              style={{
                transitionDelay:
                  live && tone === 'plain' ? word.turn * 30 + 'ms' : '0ms',
              }}
            >
              {word.text}
            </span>
          )}
        </motion.span>
      </AnimatePresence>
    </Tap>
  );
});

function useSpoken(
  words: readonly Shown[],
  time: MotionValue<number>,
  replaying: boolean,
) {
  const count = (ms: number) => {
    let low = 0;
    let high = words.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (words[middle]!.atMs <= ms) low = middle + 1;
      else high = middle;
    }
    return low - 1;
  };
  const [, setIndex] = useState(-1);
  useMotionValueEvent(time, 'change', (ms) => {
    if (replaying) setIndex(count(ms));
  });
  return replaying ? count(time.get()) : null;
}

export const Words = memo(function Words({
  transcript,
  markers,
  selected,
  range,
  time,
  replaying,
  live,
  hearing,
  loudness,
  seek,
}: {
  transcript: Transcript;
  markers: readonly Mark[];
  selected: string | null;
  range: number | null;
  time: MotionValue<number>;
  replaying: boolean;
  live: boolean;
  hearing: boolean;
  loudness: MotionValue<number>;
  seek: (at: number) => void;
}) {
  const reduced = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [shown, setShown] = useState(() => ({
    transcript,
    words: matched([], transcript),
  }));
  let { words } = shown;
  if (shown.transcript !== transcript) {
    words = matched(shown.words, transcript);
    setShown({ transcript, words });
  }
  const [still] = useState(live ? 0 : words.length);
  const spoken = useSpoken(words, time, replaying);
  const focus = markers.find((m) => m.id === selected);
  const spans =
    range !== null
      ? [{ atMs: range, endMs: Infinity }]
      : (focus ? [focus] : markers).flatMap((m) =>
          m.endMs === undefined ? [] : [{ atMs: m.atMs, endMs: m.endMs }],
        );
  const lit = words.map((word) => spans.some((span) => overlaps(word, span)));
  const heardTo = words.at(-1)?.endMs ?? 0;
  const pins = new Set(
    markers.flatMap((m) =>
      m.endMs === undefined && (!live || m.atMs <= heardTo)
        ? [
            Math.max(
              0,
              words.findLastIndex((w) => w.atMs <= m.atMs),
            ),
          ]
        : [],
    ),
  );
  const [scrolling] = useState<{ stop?: () => void }>({});
  const glide = (top: number) => {
    const el = panel.current;
    if (!el || !following.current) return;
    scrolling.stop?.();
    if (reduced) {
      el.scrollTop = top;
      return;
    }
    const run = animate(el.scrollTop, top, {
      ...GLIDE,
      onUpdate: (y) => {
        el.scrollTop = y;
      },
    });
    scrolling.stop = () => run.stop();
  };
  const release = () => {
    scrolling.stop?.();
    following.current = false;
  };
  useEffect(() => () => scrolling.stop?.(), [scrolling]);
  useEffect(() => {
    following.current = true;
  }, [live, replaying]);
  useEffect(() => {
    const el = panel.current;
    if (el && live) glide(el.scrollHeight - el.clientHeight);
  }, [words, live]);
  useEffect(() => {
    const el = panel.current;
    const id = words[spoken ?? -1]?.id;
    const word = el?.querySelector<HTMLElement>(`[data-word="${id}"]`);
    if (!el || !word) return;
    const line = parseFloat(getComputedStyle(el).lineHeight);
    const above = Math.floor(word.offsetTop / line) - 1;
    glide(
      Math.max(0, Math.min(el.scrollHeight - el.clientHeight, above * line)),
    );
  }, [spoken]);
  let sweep = 0;
  return (
    <motion.div
      ref={panel}
      layoutScroll
      onPointerDown={release}
      onWheel={release}
      className="relative -mx-2 h-50 px-2 sm:h-54 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,black_1.25rem,black_calc(100%-1.25rem),transparent)] py-4 text-[21px] leading-[1.6] font-medium tracking-[-.015em] [scrollbar-width:none] sm:text-[23px]"
    >
      <LayoutGroup>
        <AnimatePresence mode="popLayout">
          {words.map((word, i) => {
            sweep = lit[i] ? (lit[i - 1] ? sweep + 1 : 0) : 0;
            return (
              <Said
                key={word.id}
                word={word}
                tone={
                  word.draft
                    ? 'draft'
                    : spoken === null
                      ? 'plain'
                      : i > spoken
                        ? 'ahead'
                        : i === spoken
                          ? 'now'
                          : 'past'
                }
                time={time}
                arrives={word.id > still}
                lit={lit[i]!}
                ends={!lit[i + 1]}
                sweep={sweep}
                pin={pins.has(i)}
                moves={i >= words.length - MOVING ? transcript : null}
                live={live}
                seek={seek}
              />
            );
          })}
        </AnimatePresence>
        {hearing && words.length > 0 && (
          <motion.span
            aria-hidden
            layout="position"
            layoutDependency={transcript}
            transition={{ layout: GLIDE }}
            className="inline-block"
          >
            <motion.span
              style={{ scale: loudness }}
              className="inline-block size-[.42em] rounded-full bg-destructive will-change-transform"
            />
          </motion.span>
        )}
      </LayoutGroup>
    </motion.div>
  );
});
