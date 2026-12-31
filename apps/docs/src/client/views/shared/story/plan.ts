import { type Colour, shadeNamed, shadeTrack } from './colours.ts';
import type { Box, Scene } from './film.ts';
import { numberTrack, type Track } from './track.ts';

const GLIDE = 0.95;
const TINT = 0.8;
const NEAR = 170;

export interface Face {
  readonly key: string;
  readonly box: Box;
  readonly opacity: Track<number>;
  readonly size: Track<number>;
  largest: number;
}

const fontSize = (box: Box) => box.size ?? 13;
const layerNumber = (box: Box) => box.layer ?? 1;
const familyName = (id: string) => id.split('.')[0]!;

const faceKey = (box: Box) => {
  if (!box.text) return '';
  return `${box.weight ?? 560}${box.align ?? 'start'}|${box.text}`;
};

type Stage = ReadonlyMap<string, Box>;

const stacking = (scenes: readonly Scene[], stages: readonly Stage[]) => {
  const highest = new Map<string, number>();
  const above = new Map<string, number>();
  scenes.forEach(({ boxes }, i) => {
    for (const box of boxes) {
      const { id } = box;
      const root = stages[i]!.get(familyName(id));
      highest.set(id, Math.max(highest.get(id) ?? 0, layerNumber(box)));
      if (root)
        above.set(
          id,
          Math.max(above.get(id) ?? -9, layerNumber(box) - layerNumber(root)),
        );
    }
  });
  const families = [...new Set([...highest.keys()].map(familyName))];
  return (id: string) => {
    const family = familyName(id);
    const own = highest.get(id)!;
    const root = highest.get(family) ?? own;
    const step = Math.max(0, Math.min(11, (above.get(id) ?? own - root) + 5));
    return root * 4000 + families.indexOf(family) * 12 + step;
  };
};

const isSamePlace = (a: Box, b: Box) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const stagger = (boxes: readonly Box[], now: Stage, before?: Stage) => {
  const waves: string[] = [];
  const waveByFamily = new Map<string, string>();
  for (const box of boxes.toSorted((a, b) => a.y - b.y || a.x - b.x)) {
    const family = familyName(box.id);
    if (waveByFamily.has(family)) continue;
    const root = now.get(family) ?? box;
    const old = before?.get(root.id);
    if (old && isSamePlace(old, root)) {
      waveByFamily.set(family, '');
      continue;
    }
    const wave = old ? `${old.x - root.x}|${old.y - root.y}` : family;
    waveByFamily.set(family, wave);
    if (!waves.includes(wave)) waves.push(wave);
  }
  const step = Math.min(0.045, 0.24 / Math.max(1, waves.length));
  return (id: string) =>
    Math.max(0, waves.indexOf(waveByFamily.get(familyName(id)) ?? '')) * step;
};

const PLACE = ['x', 'y', 'width', 'height'] as const;
const TINTS = [
  ['fill', 'none'],
  ['line', 'none'],
  ['ink', 'ink'],
] as const satisfies readonly (readonly ['fill' | 'line' | 'ink', Colour])[];

const newPart = (id: string, layer: number) => ({
  id,
  layer,
  faces: [] as Face[],
  x: numberTrack(0),
  y: numberTrack(0),
  width: numberTrack(0),
  height: numberTrack(0),
  radius: numberTrack(0),
  opacity: numberTrack(0),
  shadow: numberTrack(0),
  drop: numberTrack(0),
  rise: numberTrack(0),
  turn: numberTrack(0),
  thick: numberTrack(1.1),
  fill: shadeTrack('none'),
  line: shadeTrack('none'),
  ink: shadeTrack('ink'),
});

export type Part = ReturnType<typeof newPart>;

const placeAt = (part: Part, box: Box, at: number) => {
  for (const key of PLACE) part[key].jump(at, box[key]);
  part.radius.jump(at, box.radius ?? 0);
  part.turn.jump(at, box.turn ?? 0);
  part.thick.jump(at, box.thick ?? 1.1);
};

const placeBy = (part: Part, box: Box, at: number) => {
  const takes = box.takes ?? GLIDE;
  for (const key of PLACE) part[key].move(at, box[key], takes);
  part.radius.move(at, box.radius ?? 0, takes);
  part.turn.move(at, box.turn ?? 0, takes);
  part.thick.move(at, box.thick ?? 1.1, takes);
};

const tintAt = (part: Part, box: Box, at: number) => {
  for (const [key, plain] of TINTS)
    part[key].jump(at, shadeNamed(box[key] ?? plain));
  part.shadow.jump(at, box.shadow ?? 0);
};

const tintBy = (part: Part, box: Box, at: number) => {
  for (const [key, plain] of TINTS)
    part[key].move(at, shadeNamed(box[key] ?? plain), TINT);
  part.shadow.move(at, box.shadow ?? 0, TINT);
};

const faceIn = (part: Part, box: Box) => {
  const key = faceKey(box);
  if (!key) return undefined;
  const known = part.faces.find((face) => face.key === key);
  const face = known ?? {
    key,
    box,
    opacity: numberTrack(0),
    size: numberTrack(fontSize(box)),
    largest: 0,
  };
  if (!known) part.faces.push(face);
  face.largest = Math.max(face.largest, fontSize(box));
  return face;
};

const speakAt = (part: Part, box: Box, at: number) => {
  const face = faceIn(part, box);
  for (const other of part.faces) if (other !== face) other.opacity.jump(at, 0);
  face?.opacity.jump(at, 1);
  face?.size.jump(at, fontSize(box));
};

const speakBy = (part: Part, box: Box, at: number, moves = at) => {
  const face = faceIn(part, box);
  const others = part.faces.filter((other) => other !== face);
  for (const other of others) other.opacity.move(at, 0, 0.25);
  if (!face) return;
  const isShown = face.opacity.latest > 0;
  const waits = others.some(({ opacity }) => opacity.moves.at(-1)?.at === at);
  face.opacity.move(at + (waits ? 0.2 : 0), 1, 0.35);
  if (isShown) face.size.move(moves, fontSize(box), box.takes ?? GLIDE);
  else face.size.jump(at, fontSize(box));
};

export const planFilm = (scenes: readonly Scene[]): readonly Part[] => {
  const stages: readonly Stage[] = scenes.map(
    ({ boxes }) => new Map(boxes.map((box) => [box.id, box])),
  );
  const layerOn = stacking(scenes, stages);
  const delays = scenes.map(({ boxes }, i) =>
    stagger(boxes, stages[i]!, stages[i - 1]),
  );

  const appear = (part: Part, box: Box, i: number, delay: number) => {
    const { at, boxes } = scenes[i]!;
    const before = stages[i - 1];
    const source = box.from ? before?.get(box.from) : undefined;
    if (source) {
      placeAt(part, source, at);
      tintAt(part, source, at);
      part.opacity.jump(at, source.opacity ?? 1);
      part.drop.jump(at, 0);
      const align = box.text ? box.align : source.align;
      speakAt(part, { ...source, ...(align && { align }) }, at);
      return true;
    }
    if (box.rises) {
      placeAt(part, box, at);
      tintAt(part, box, at);
      speakAt(part, box, at);
      part.drop.jump(at, 0);
      part.opacity.jump(at, 0);
      part.rise.jump(at, 1);
      const says = at + (box.late ?? 0) + delay * 0.5;
      part.opacity.jump(says, box.opacity ?? 1);
      part.rise.move(says, 0, 0.6, true);
      return false;
    }
    const family = familyName(box.id);
    const body = box.id === family ? undefined : stages[i]!.get(family);
    const wasBody =
      body &&
      (before?.get(family) ?? (body.from ? before?.get(body.from) : undefined));
    const carrier =
      wasBody && Math.abs(wasBody.width - body.width) < NEAR
        ? wasBody
        : undefined;
    const isTight = !!wasBody && body.width - wasBody.width > 8;
    const isOpening = boxes.some(
      (other) => layerNumber(other) <= 1 && other.from,
    );
    if (body && carrier) {
      placeAt(
        part,
        {
          ...box,
          x: box.x + carrier.x - body.x,
          y: box.y + carrier.y - body.y,
        },
        at,
      );
      placeBy(part, box, at + delay);
    } else placeAt(part, box, at);
    tintAt(part, box, at);
    part.drop.jump(at, i && !carrier ? 1 : 0);
    part.opacity.jump(at, i ? 0 : (box.opacity ?? 1));
    const shows =
      at + (box.late ?? (isTight || isOpening ? 0.55 : 0.28)) + delay;
    part.drop.move(shows, 0, 0.55, true);
    part.opacity.move(shows, box.opacity ?? 1, 0.45, true);
    speakAt(part, box, at);
    return false;
  };

  const leave = (part: Part, was: Box, i: number, delay: number) => {
    const { at, boxes, into } = scenes[i]!;
    const now = stages[i]!;
    const before = stages[i - 1]!;
    const isTaken = boxes.some(
      (box) =>
        box.from === was.id &&
        !before.has(box.id) &&
        faceKey(box) === faceKey(was),
    );
    if (isTaken) {
      part.opacity.jump(at, 0);
      return;
    }
    const goal = now.get(into[was.id] ?? '');
    if (goal) {
      placeBy(part, goal, at);
      part.fill.move(at, shadeNamed(goal.fill ?? 'none'), TINT);
      for (const face of part.faces) face.opacity.move(at, 0, 0.2);
      part.opacity.move(at + GLIDE * 0.4, 0, 0.3);
      return;
    }
    if (was.rises) {
      part.rise.move(at, -1, 0.34);
      part.opacity.move(at + 0.04, 0, 0.2);
      return;
    }
    const family = familyName(was.id);
    const body = was.id === family ? undefined : before.get(family);
    const next = now.get(family) ?? now.get(into[family] ?? '');
    if (body && next) {
      const starts = now.has(family) ? at + delay : at;
      part.x.move(starts, was.x + next.x - body.x, GLIDE);
      part.y.move(starts, was.y + next.y - body.y, GLIDE);
    }
    part.opacity.move(at, 0, 0.28);
  };

  const ids = new Set(scenes.flatMap(({ boxes }) => boxes.map(({ id }) => id)));
  return [...ids].map((id) => {
    const part = newPart(id, layerOn(id));
    let was: Box | undefined;
    scenes.forEach(({ at }, i) => {
      const box = stages[i]!.get(id);
      const delay = delays[i]!(id);
      if (!box) {
        if (was) leave(part, was, i, delay);
        was = undefined;
        return;
      }
      const isNew = !was;
      was = box;
      if (isNew && !appear(part, box, i, delay)) return;
      const starts = at + delay;
      placeBy(part, box, starts);
      tintBy(part, box, starts);
      part.opacity.move(starts, box.opacity ?? 1, 0.55);
      speakBy(part, box, starts + (isNew ? 0.15 : 0), starts);
    });
    return part;
  });
};
