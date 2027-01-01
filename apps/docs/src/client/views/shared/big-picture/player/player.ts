import {
  isSameSight,
  mainStory,
  type Moment,
  type Placed,
  sightOn,
  skipWithinTopic,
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
  readonly picks: number;
  readonly told: ReadonlySet<Placed>;
}

type Phase = 'before' | 'during' | 'after';

const STILL = 500;
const BETWEEN_SENTENCES = 400;
const TO_SETTLE = { still: 400, picked: 750, move: 850 };
const TICK = 50;
const A_LITTLE_EARLY = 0.15;

const isMove = (from: Moment, to: Moment) =>
  !isSameSight(sightOn(from), sightOn(to));
const quietBefore = (from: Moment | undefined, to: Moment) => {
  if (!from) return TO_SETTLE.picked;
  return isMove(from, to) ? TO_SETTLE.move : TO_SETTLE.still;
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
    picks: 0,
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

  const wordAt = (time: number) =>
    (clip()?.at.filter((start) => start <= time + A_LITTLE_EARLY).length ?? 0) -
    1;
  const listen = () => {
    clearInterval(listening);
    listening = setInterval(() => {
      const word = wordAt(audio?.currentTime ?? 0);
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
    const from = moment();
    const to = now.story[now.at + 1];
    later(goOn, from && to && !isMove(from, to) ? BETWEEN_SENTENCES : STILL);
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
      picks: now.picks + 1,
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

  const secondsIn = ({ line }: Moment) => voice.get(line.says)?.seconds ?? 0;
  const timeNow = () => {
    const now = moment();
    if (phase === 'before' || !now) return 0;
    return phase === 'after' ? secondsIn(now) : (audio?.currentTime ?? 0);
  };
  const skip = (by: number) => {
    const from = moment();
    if (!from || !now.hasBegun) return;
    const here = { at: now.at, time: timeNow() };
    const there = skipWithinTopic(now.story, here, by, secondsIn);
    if (there === here) return;
    hush();
    set({ at: there.at, isPicked: false, isOver: false });
    if (there.at !== here.at) load();
    if (audio) audio.currentTime = there.time;
    phase = 'during';
    set({ word: wordAt(there.time) });
    const to = moment();
    if (now.isPlaying && to)
      later(speak, isMove(from, to) ? TO_SETTLE.move : 0);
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
    skip,
    toggle: () => (now.isPlaying ? pause() : play()),
  };
};

export type Player = ReturnType<typeof createPlayer>;
