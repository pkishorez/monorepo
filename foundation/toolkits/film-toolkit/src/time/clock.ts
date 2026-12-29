import { guessSeconds, type Recordings, wordStart } from './voice.ts';

export interface Action {
  readonly who: string;
  readonly what: string;
  readonly start: number;
  readonly end: number;
}

export interface Line extends Action {
  readonly voice: string | undefined;
  readonly file: string | undefined;
}

export type On = (word: string, time?: number) => number;

export interface Chapter {
  readonly title: string;
  readonly start: number;
}

export interface Sound {
  readonly url: string;
  readonly at: number;
  readonly gain: number;
}

export interface When {
  readonly at?: number;
}

const REST = 0.35;
const BREATH = 0.25;

export class Clock {
  readonly actions: Action[] = [];
  readonly lines: Line[] = [];
  readonly chapters: Chapter[] = [];
  readonly sounds: Sound[] = [];
  readonly #recordings: Recordings;
  #now = 0.6;
  #together: number | undefined;

  constructor(recordings: Recordings) {
    this.#recordings = recordings;
  }

  start({ at }: When, freeAt = 0) {
    return Math.max(at ?? this.#together ?? this.#now, freeAt);
  }

  did<A extends Action>(action: A): A {
    this.actions.push(action);
    this.#now = Math.max(this.#now, action.end + REST);
    return action;
  }

  together(write: () => void) {
    const outer = this.#together;
    this.#together = this.#now;
    write();
    this.#together = outer;
  }

  rest(seconds: number) {
    this.#now += seconds;
  }

  chapter(title: string) {
    this.chapters.push({ title, start: this.chapters.length ? this.#now : 0 });
  }

  sound(url: string, at: number, gain: number) {
    this.sounds.push({ url, at, gain });
  }

  say(text: string, during?: (on: On) => void, voice?: string): Line {
    const start = this.start({}, (this.lines.at(-1)?.end ?? 0) + BREATH);
    const recording = this.#recordings[text];
    const line: Line = {
      who: 'voice',
      what: text,
      voice,
      start,
      end: start + (recording?.seconds ?? guessSeconds(text)),
      file: recording?.file,
    };
    this.lines.push(line);
    this.actions.push(line);
    this.#now = start;
    if (during) {
      const { seconds = line.end - start, words } = recording ?? {};
      this.together(() =>
        during(
          (word, time) =>
            start +
            wordStart(text, { seconds, ...(words && { words }) }, word, time),
        ),
      );
      this.#now = line.end;
    }
    return line;
  }

  get end() {
    return Math.max(...this.actions.map((action) => action.end), 0) + 1.4;
  }
}
