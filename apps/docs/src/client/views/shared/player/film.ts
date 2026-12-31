import type { Colour } from './colours.ts';

export const WIDTH = 380;
export const HEIGHT = 430;

export type Tone = 'text' | 'key' | 'name' | 'value' | 'string' | 'dim';
export type CodeLine = readonly (readonly [text: string, tone: Tone])[];

export interface Box {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius?: number;
  readonly fill?: Colour;
  readonly line?: Colour;
  readonly ink?: Colour;
  readonly text?: string;
  readonly code?: CodeLine;
  readonly size?: number;
  readonly weight?: number;
  readonly isMono?: boolean;
  readonly align?: 'start' | 'center' | 'end';
  readonly inset?: number;
  readonly opacity?: number;
  readonly shadow?: number;
  readonly layer?: number;
  readonly from?: string | undefined;
}

export interface Scene {
  readonly at: number;
  readonly boxes: readonly Box[];
  readonly into: Readonly<Record<string, string>>;
}

export interface Line {
  readonly id: string;
  readonly who: 'asks' | 'explains';
  readonly text: string;
  readonly at: number;
  readonly end: number;
  readonly words: readonly (readonly [word: string, at: number])[];
}

export interface Chapter {
  readonly name: string;
  readonly at: number;
}

export interface Script {
  readonly seconds: number;
  readonly chapters: readonly Chapter[];
  readonly lines: readonly Line[];
}

export interface Fonts {
  readonly sans: string;
  readonly mono: string;
}

export interface Film {
  readonly script: Script;
  readonly voice: string;
  readonly scenes: (fonts: Fonts) => readonly Scene[];
}
