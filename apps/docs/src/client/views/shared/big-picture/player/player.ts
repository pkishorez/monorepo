import {
  isSameSight,
  mainStory,
  type Moment,
  type Placed,
  sightOn,
  stopBetween,
  storyStartingAt,
} from '../story/index.ts';
import type { Voice } from './voice.ts';

export interface Telling {
  readonly story: readonly Moment[];
  readonly at: number;
  readonly word: number;
  readonly isPlaying: boolean;
  readonly hasBegun: boolean;
  readonly isOver: boolean;
  readonly isPicked: boolean;
  readonly told: ReadonlySet<Placed>;
}

type Phase = 'before' | 'during' | 'after';

const REST = 350;
const REST_AFTER_TOPIC = 900;
const TO_SETTLE = { still: 250, picked: 750, move: 1200, twoMoves: 2800 };
const TICK = 50;
const A_LITTLE_EARLY = 0.05;

const quietBefore = (from: Moment | undefined, to: Moment) => {
  if (!from) return TO_SETTLE.picked;
  const [was, next] = [sightOn(from), sightOn(to)];
  if (isSameSight(was, next)) return TO_SETTLE.still;
  return stopBetween(was, next) ? TO_SETTLE.twoMoves : TO_SETTLE.move;
};

export const createPlayer = (root: Placed, end: string, voice: Voice) => {
  let now: Telling = {
    story: mainStory(root, end),
    at: 0,
    word: -1,
    isPlaying: false,
    hasBegun: false,
    isOver: false,
    isPicked: true,
    told: new Set(),
  };
  let phase: Phase = 'before';
  let audio: HTMLAudioElement | null = null;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let listening: ReturnType<typeof setInterval> | undefined;
  const hearers = new Set<() => void>();

  const set = (next: Partial<Telling>) => {
    now = { ...now, ...next };
    for (const hear of hearers) hear();
  };
  const moment = () => now.story[now.at];
  const clip = () => voice.get(moment()?.line.says ?? '');
  const later = (then: () => void, wait: number) => {
    clearTimeout(waiting);
    waiting = setTimeout(then, wait);
  };
  const hush = () => {
    clearTimeout(waiting);
    clearInterval(listening);
    audio?.pause();
  };

  const listen = () => {
    clearInterval(listening);
    listening = setInterval(() => {
      const time = (audio?.currentTime ?? 0) + A_LITTLE_EARLY;
      const word =
        (clip()?.at.filter((start) => start <= time).length ?? 0) - 1;
      if (word > now.word) set({ word });
    }, TICK);
  };
  const speak = () => {
    phase = 'during';
    listen();
    audio?.play().catch((cause: unknown) => {
      if (!(cause instanceof DOMException) || cause.name !== 'NotAllowedError')
        return;
      hush();
      set({ isPlaying: false });
    });
  };
  const load = () => {
    const source = clip()?.source;
    if (audio && source) audio.src = source;
  };
  const arrive = (from: Moment | undefined) => {
    const to = moment();
    if (!to) return;
    phase = 'before';
    load();
    if (now.isPlaying) later(speak, quietBefore(from, to));
  };
  const goOn = () => {
    const from = moment();
    const to = now.story[now.at + 1];
    if (!from) return;
    const told =
      to?.topic === from.topic ? now.told : new Set([...now.told, from.topic]);
    if (!to) return set({ isOver: true, isPlaying: false, told });
    set({ at: now.at + 1, word: -1, isPicked: false, told });
    arrive(from);
  };
  const rest = () => {
    const isLast = now.story[now.at + 1]?.topic !== moment()?.topic;
    later(goOn, isLast ? REST_AFTER_TOPIC : REST);
  };
  const finish = () => {
    clearInterval(listening);
    phase = 'after';
    set({ word: Infinity });
    rest();
  };
  const unlock = () => {
    audio?.play().catch(() => {});
    audio?.pause();
  };

  const startAt = (topic: Placed) => {
    hush();
    set({
      story: storyStartingAt(root, end, topic),
      at: 0,
      word: -1,
      isPlaying: true,
      hasBegun: true,
      isOver: false,
      isPicked: true,
    });
    load();
    unlock();
    arrive(undefined);
  };
  const pause = () => {
    if (!now.isPlaying) return;
    hush();
    set({ isPlaying: false });
  };
  const play = () => {
    if (now.isOver || !now.hasBegun) return startAt(root);
    set({ isPlaying: true });
    if (phase === 'during') return speak();
    if (phase === 'after') return rest();
    unlock();
    later(speak, TO_SETTLE.still);
  };

  return {
    hear: (hear: () => void) => {
      hearers.add(hear);
      return () => hearers.delete(hear);
    },
    now: () => now,
    speakWith: (element: HTMLAudioElement | null) => {
      if (!element) hush();
      audio?.removeEventListener('ended', finish);
      audio = element;
      audio?.addEventListener('ended', finish);
      load();
    },
    startAt,
    pause,
    toggle: () => (now.isPlaying ? pause() : play()),
  };
};

export type Player = ReturnType<typeof createPlayer>;
