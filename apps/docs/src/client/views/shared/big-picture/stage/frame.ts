import {
  everyTopic,
  isSeen,
  type Moment,
  type Placed,
  sightOn,
} from '../story/index.ts';
import {
  around,
  type Box,
  layOut,
  type Measures,
  mix,
  mixBoxes,
  type Size,
} from './layout.ts';

type Shares = ReadonlyMap<Placed, number>;

interface Camera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface Frame {
  readonly boxes: ReadonlyMap<Placed, Box>;
  readonly grown: Shares;
  readonly seen: Shares;
  readonly camera: Camera;
}

export const frameFor = (
  root: Placed,
  now: Moment,
  stage: Size,
  measures: Measures,
): Frame => {
  const sight = sightOn(now);
  const all = everyTopic(root);
  const seen = new Set(all.filter((one) => isSeen(root, now, one)));
  const boxes = layOut(
    root,
    measures,
    (one) => one === sight.open,
    (one) => seen.has(one),
  );
  const at = around(
    sight.isWhole
      ? [...boxes.values()]
      : sight.around.flatMap((one) => boxes.get(one) ?? []),
  );
  return {
    boxes,
    grown: new Map(
      [sight.open, sight.lifted].flatMap((one) =>
        one ? [[one, 1] as const] : [],
      ),
    ),
    seen: new Map([...seen].map((one) => [one, 1])),
    camera: {
      x: at.x + at.width / 2,
      y: at.y + at.height / 2,
      scale: sight.isWhole
        ? Math.min(
            1,
            (stage.width - 24) / at.width,
            (stage.height - 40) / at.height,
          )
        : 1,
    },
  };
};

const mixShares = (from: Shares, to: Shares, share: number): Shares =>
  new Map(
    [...new Set([...from.keys(), ...to.keys()])].map((one) => [
      one,
      mix(from.get(one) ?? 0, to.get(one) ?? 0, share),
    ]),
  );

export const mixFrames = (from: Frame, to: Frame, share: number): Frame => ({
  boxes: new Map(
    [...to.boxes].map(([one, box]) => [
      one,
      mixBoxes(from.boxes.get(one) ?? box, box, share),
    ]),
  ),
  grown: mixShares(from.grown, to.grown, share),
  seen: mixShares(from.seen, to.seen, share),
  camera: {
    x: mix(from.camera.x, to.camera.x, share),
    y: mix(from.camera.y, to.camera.y, share),
    scale: mix(from.camera.scale, to.camera.scale, share),
  },
});
