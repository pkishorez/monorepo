import type { Theme } from '../theme/index.ts';
import type { Block, Need } from '../blocks/index.ts';
import { Camera } from '../camera/index.ts';
import { PlacedBlock, type Spot } from '../moves/index.ts';
import {
  type Action,
  type Chapter,
  Clock,
  type Line,
  type On,
  type Recordings,
  type Sound,
} from '../time/index.ts';

export interface Studio {
  readonly add: <Moves>(
    name: string,
    block: Block<Moves>,
    spot?: Spot,
  ) => PlacedBlock & Moves;
  readonly camera: Camera;
  readonly chapter: (title: string) => void;
  readonly say: (
    text: string,
    during?: (on: On) => void,
    voice?: string,
  ) => Line;
  readonly together: (write: () => void) => void;
  readonly rest: (seconds: number) => void;
  readonly sound: (url: string, at: number, gain?: number) => void;
}

export type FilmShape = 'wide' | 'tall';

const RATIOS: Readonly<Record<FilmShape, number>> = {
  wide: 16 / 9,
  tall: 9 / 16,
};

export type Daylight = (t: number, theme: Theme) => Theme;

export interface Film {
  readonly title: string;
  readonly write: (studio: Studio) => void;
  readonly sideBySide: boolean;
  readonly onWall: boolean;
  readonly theme: (base: Theme) => Theme;
  readonly daylight?: Daylight | undefined;
  readonly shape: FilmShape;
}

export const film = (
  title: string,
  write: Film['write'],
  {
    sideBySide = false,
    onWall = false,
    shape = 'wide',
    theme = (base) => base,
    daylight,
  }: {
    readonly sideBySide?: boolean;
    readonly onWall?: boolean;
    readonly shape?: FilmShape;
    readonly theme?: Film['theme'];
    readonly daylight?: Daylight;
  } = {},
): Film => ({ title, write, sideBySide, onWall, shape, theme, daylight });

export interface Score {
  readonly title: string;
  readonly sideBySide: boolean;
  readonly onWall: boolean;
  readonly theme: (base: Theme) => Theme;
  readonly daylight?: Daylight | undefined;
  readonly ratio: number;
  readonly seconds: number;
  readonly blocks: readonly PlacedBlock[];
  readonly camera: Camera;
  readonly actions: readonly Action[];
  readonly lines: readonly Line[];
  readonly chapters: readonly Chapter[];
  readonly sounds: readonly Sound[];
  readonly needs: readonly Need[];
}

export const writeScore = (
  { title, write, sideBySide, onWall, shape, theme, daylight }: Film,
  { recordings = {} }: { readonly recordings?: Recordings } = {},
): Score => {
  const clock = new Clock(recordings);
  const ratio = RATIOS[shape];
  const camera = new Camera(clock, sideBySide ? ratio / 2 : ratio);
  if (onWall) camera.stand({ turn: 0, tilt: 0, lens: 9 });
  const blocks: PlacedBlock[] = [];
  write({
    camera,
    add: <Moves>(name: string, block: Block<Moves>, spot: Spot = [0, 0]) => {
      const placed = new PlacedBlock(name, block, spot, clock);
      const own = placed.own as Moves;
      blocks.push(placed);
      return Object.assign(placed, own);
    },
    chapter: (name) => clock.chapter(name),
    say: (text, during, voice) => clock.say(text, during, voice),
    together: (inside) => clock.together(inside),
    rest: (seconds) => clock.rest(seconds),
    sound: (url, at, gain = 0.4) => clock.sound(url, at, gain),
  });
  return {
    title,
    sideBySide,
    onWall,
    theme,
    daylight,
    ratio,
    seconds: clock.end,
    blocks,
    camera,
    actions: clock.actions,
    lines: clock.lines,
    chapters: clock.chapters,
    sounds: clock.sounds,
    needs: [...new Set(blocks.flatMap(({ block }) => block.needs))],
  };
};
