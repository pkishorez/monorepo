import type { Colour } from './colours.ts';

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
  readonly size?: number;
  readonly weight?: number;
  readonly align?: 'start' | 'center' | 'end';
  readonly inset?: number;
  readonly opacity?: number;
  readonly shadow?: number;
  readonly layer?: number;
  readonly late?: number;
  readonly on?: string;
  readonly rises?: boolean;
  readonly turn?: number;
  readonly thick?: number;
  readonly takes?: number;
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
