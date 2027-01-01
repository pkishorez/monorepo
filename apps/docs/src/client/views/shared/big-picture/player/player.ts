import {
  isSameSight,
  mainStory,
  type Moment,
  type Placed,
  sightOn,
  secondsUpTo,
  spokenAfter,
  storyWith,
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
  readonly isHeld: boolean;
  readonly share: number;
  readonly told: ReadonlySet<Placed>;
}

type Phase = 'before' | 'during' | 'after';

const STILL = 500;
const BETWEEN_SENTENCES = 400;
const TO_SETTLE = { still: 400, picked: 1000, move: 850 };
const TICK = 50;
const A_LITTLE_EARLY = 0.15;
const STILL_TO_HEAR = 1;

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
    isHeld: false,
    share: 0,
    told: new Set(),
  };
  let phase: Phase = 'before';
  let audio: HTMLAudioElement | null = null;
  let landed = 0;
  let loaded: Moment | undefined;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let listening: ReturnType<typeof setInterval> | undefined;
  const hearers = new Set<() => void>();

  const secondsIn = ({ line }: Moment) => voice.get(line.says)?.seconds ?? 0;
  const secondsInAll = () =>
    now.story.reduce((sum, moment) => sum + secondsIn(moment), 0);
  const shareHeard = () => {
    const here = now.story[now.at];
    if (!here) return 0;
    const time =
      now.word === Infinity
        ? secondsIn(here)
        : (voice.get(here.line.says)?.at[now.word] ?? 0);
    const heard = secondsUpTo(now.story, { at: now.at, time }, secondsIn);
    return heard / (secondsInAll() || 1);
  };

  const set = (next: Partial<Omit<Telling, 'share'>>) => {
    now = { ...now, ...next };
    now = { ...now, share: shareHeard() };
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
    loaded = moment();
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
    const story = storyWith(root, end, topic);
    set({
      story,
      at: story.findIndex((one) => one.topic === topic),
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

  const secondsNow = () => {
    const here = moment();
    if (!here) return 0;
    const time = {
      before: 0,
      during: audio?.currentTime ?? 0,
      after: secondsIn(here),
    }[phase];
    return secondsUpTo(now.story, { at: now.at, time }, secondsIn);
  };
  const landOn = (seconds: number) => {
    const end = secondsInAll() - STILL_TO_HEAR;
    const { at, time } = spokenAfter(
      now.story,
      Math.min(seconds, end),
      secondsIn,
    );
    phase = 'during';
    landed = time;
    if (at !== now.at) set({ at, word: -1 });
    const word = wordAt(time);
    if (word !== now.word || now.isPicked || now.isOver)
      set({
        word,
        isPicked: false,
        isOver: false,
        isPlaying: now.isPlaying || now.isOver,
      });
  };
  const goOnFrom = (from: Moment | undefined) => {
    const to = moment();
    if (loaded !== to) load();
    if (audio) audio.currentTime = landed;
    if (now.isPlaying && from && to)
      later(speak, isMove(from, to) ? TO_SETTLE.move : 0);
  };
  const skip = (by: number) => {
    const from = moment();
    const seconds = secondsNow();
    if (!now.hasBegun) return;
    if (by > 0 && seconds >= secondsInAll() - STILL_TO_HEAR) return;
    hush();
    landOn(seconds + by);
    goOnFrom(from);
  };
  const hold = () => {
    const from = moment();
    const seconds = secondsNow();
    hush();
    set({ isHeld: true });
    return {
      moveBy: (share: number) => landOn(seconds + share * secondsInAll()),
      letGo: () => {
        set({ isHeld: false });
        goOnFrom(from);
      },
    };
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
    hold,
    toggle: () => (now.isPlaying ? pause() : play()),
  };
};

export type Player = ReturnType<typeof createPlayer>;
