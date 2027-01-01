export const LAG_MS = 180;

const PEAK_MS = 50;
const PITCH = 3.75;
const ROWS = 5;
const SHADES = 28;
const TRAVEL_MS = 420;
const EDGE = 30;
const HISS = 0.01;
const QUIET = 0.05;
const DIM = 0.07;

/** How loud it was, one peak from 0 to 1 for each 50 ms, `from` being the index of the first. */
export interface VoiceWave {
  readonly from: number;
  readonly peaks: ReadonlyArray<number>;
}

/** Everything one frame of the dots is drawn from. */
export interface DotScene {
  readonly width: number;
  readonly height: number;
  /** Where the dots start and end, in px from the left. */
  readonly left: number;
  readonly right: number;
  /** How long the dots have moved, in ms. */
  readonly clock: number;
  /** The moment of the recording in the middle, in ms. */
  readonly head: number;
  /** From 0, a still line, to 1, following the voice. */
  readonly hearing: number;
  /** From 0 to 1, how strongly light runs through the dots, for a wait. */
  readonly working: number;
  /** From 0 to 1, how much of the dots shows. */
  readonly shown: number;
  readonly wave: VoiceWave;
  readonly loudest: number;
}

/** The dots in one color and for one screen, drawn once and stamped after. */
export interface DotLook {
  readonly dots: number;
  readonly ink: string;
  readonly sheet: HTMLCanvasElement;
  readonly cell: number;
  readonly field: HTMLCanvasElement;
  fieldAt: string;
}

const unit = (n: number) => Math.max(0, Math.min(1, n));

/** Eases 0 to 1 in and out. */
export const soft = (n: number) => unit(n) ** 2 * (3 - 2 * unit(n));

const bell = (distance: number, wide: number) =>
  Math.exp(-((distance / wide) ** 2));

export function heardAt(
  { from, peaks }: VoiceWave,
  ms: number,
  loudest: number,
) {
  const place = ms / PEAK_MS - from - 0.5;
  const i = Math.floor(place);
  const near = (n: number) =>
    ((peaks[n - 1] ?? 0) + 2 * (peaks[n] ?? 0) + (peaks[n + 1] ?? 0)) / 4;
  const peak = near(i) + (near(i + 1) - near(i)) * (place - i);
  return unit((peak - HISS) / (Math.max(QUIET, loudest) - HISS)) ** 0.7;
}

/** Where the columns of dots are in a width. */
export const dotGrid = (width: number) => {
  const columns = Math.floor(width / PITCH);
  const inset = (width - (columns - 1) * PITCH) / 2;
  return {
    columns,
    pitch: PITCH,
    inset,
    x: (column: number) => inset + column * PITCH,
  };
};

export function dotLook(ink: string, dots: number): DotLook {
  const sheet = document.createElement('canvas');
  const cell = Math.ceil(PITCH * dots);
  sheet.width = cell * (SHADES + 1);
  sheet.height = cell;
  const pen = sheet.getContext('2d')!;
  pen.fillStyle = ink;
  for (let shade = 1; shade <= SHADES; shade++) {
    const light = shade / SHADES;
    pen.globalAlpha = light;
    pen.beginPath();
    pen.arc(
      (shade + 0.5) * cell,
      cell / 2,
      (0.85 + 0.5 * light) * dots,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
  const field = document.createElement('canvas');
  return { dots, ink, sheet, cell, field, fieldAt: '' };
}

const lobe = (turn: number) => Math.tanh(1.7 * Math.sin(turn)) / Math.tanh(1.7);

function strands(scene: DotScene, across: number) {
  const t = scene.clock / 1000;
  const loud = heardAt(
    scene.wave,
    scene.head - Math.abs(across) * TRAVEL_MS,
    scene.loudest,
  );
  const tall = 0.55 + loud * (ROWS - 1);
  const turn = across * 4.7 + t * 1.7;
  const top = tall * (0.8 + 0.2 * Math.sin(across * 2.6 - t)) * lobe(turn);
  const bottom =
    -tall *
    (0.8 + 0.2 * Math.sin(across * 2 + t * 0.8 + 2)) *
    lobe(turn + 0.35 * Math.sin(t * 0.6));
  const bright = 0.45 + 0.55 * soft(loud * 1.8);
  return (row: number) => {
    const near = Math.min(Math.abs(row - top), Math.abs(row - bottom));
    const inside = row > Math.min(top, bottom) && row < Math.max(top, bottom);
    return (
      bright *
      Math.max(bell(near, 0.55), 0.2 * bell(near, 1.7), inside ? 0.12 : 0)
    );
  };
}

/** The light that runs through the field while it waits, at `x`. */
export function pulseAt(
  scene: Pick<DotScene, 'working' | 'left' | 'right' | 'clock'>,
  x: number,
) {
  if (scene.working < 0.01) return 0;
  const span = scene.right - scene.left;
  let light = 0;
  for (let i = 0; i < 3; i++) {
    const along = (scene.clock / 1900 + i / 3) % 1;
    light += bell(x - (scene.left + along * span), 13);
  }
  return scene.working * unit(light);
}

const edgeOf = ({ left, right }: DotScene, x: number) =>
  soft((x - left) / EDGE) * soft((right - x) / EDGE);

function stamp(
  pen: CanvasRenderingContext2D,
  { dots, sheet, cell }: DotLook,
  x: number,
  y: number,
  light: number,
) {
  const shade = Math.round(unit(light) * SHADES);
  if (!shade) return;
  const atX = Math.round(x * dots - cell / 2);
  const atY = Math.round(y * dots - cell / 2);
  pen.drawImage(sheet, shade * cell, 0, cell, cell, atX, atY, cell, cell);
}

function paintField(scene: DotScene, look: DotLook) {
  const { field } = look;
  const { width, height } = scene;
  const at = [width, height, scene.left, scene.right].join();
  if (look.fieldAt === at) return;
  look.fieldAt = at;
  field.width = Math.round(width * look.dots);
  field.height = Math.round(height * look.dots);
  const pen = field.getContext('2d')!;
  const { columns, x: place } = dotGrid(width);
  for (let column = 0; column < columns; column++) {
    const x = place(column);
    const edge = edgeOf(scene, x);
    if (edge < 0.01) continue;
    for (let row = -ROWS; row <= ROWS; row++)
      stamp(pen, look, x, height / 2 + row * PITCH, DIM * bell(row, 4) * edge);
  }
}

/** Draws the dots of one frame, over what `pen` already holds. */
export function paintDots(
  pen: CanvasRenderingContext2D,
  scene: DotScene,
  look: DotLook,
) {
  const { left, right, hearing, height, shown } = scene;
  if (shown < 0.01) return;
  const span = Math.max(1, right - left);
  const { columns, x: place } = dotGrid(scene.width);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalAlpha = shown;
  paintField(scene, look);
  pen.drawImage(look.field, 0, 0);
  for (let column = 0; column < columns; column++) {
    const x = place(column);
    const edge = edgeOf(scene, x);
    if (edge < 0.01) continue;
    const across = ((x - (left + right) / 2) / span) * 2;
    const live = hearing > 0.01 ? strands(scene, across) : null;
    const pulse = pulseAt(scene, x);
    for (let row = -ROWS; row <= ROWS; row++) {
      const light = Math.max(
        row === 0 ? 0.34 * (1 - hearing) : 0,
        hearing * (live?.(row) ?? 0),
        pulse * bell(row, 1.6),
      );
      if (light > DIM)
        stamp(pen, look, x, height / 2 + row * PITCH, light * edge);
    }
  }
}
