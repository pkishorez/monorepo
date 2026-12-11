import type { Pose } from './painter.ts';
import { labelsOf } from './shapes/index.ts';
import type { Clock, Label, ShapeName } from './shapes/index.ts';

const BASE =
  'absolute left-0 top-0 whitespace-nowrap font-mono text-[11px] leading-[18px] lg:text-xs lg:leading-5 will-change-transform transition-colors duration-300';
const KINDS = {
  name: 'rounded bg-(--field-label) px-1 text-muted-foreground data-[lit]:text-(--field-accent)',
  note: 'rounded bg-(--field-label) px-1 text-muted-foreground/80',
  message:
    'rounded-full border border-border bg-(--field-light) px-2 text-foreground dark:bg-background',
} as const;

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
};

export const formedOf = (blend: number): readonly [number, number] => [
  1 - smooth(0, 0.25, blend),
  smooth(0.75, 1, blend),
];

type Span = {
  readonly el: HTMLSpanElement;
  readonly dot?: HTMLSpanElement | undefined;
  text: string;
  kind: string;
  lit: boolean;
  shown: boolean;
};

export type LabelFrame = {
  readonly shapes: ReadonlyArray<{
    readonly name: ShapeName;
    readonly pose: Pose;
    readonly formed: number;
  }>;
  readonly clock: Clock;
  readonly width: number;
  readonly height: number;
  readonly aspect: number;
  readonly distance: number;
  readonly room?: { readonly top: number; readonly bottom: number } | undefined;
};

export function labelLayer(parent: HTMLElement, debug: boolean) {
  const layer = document.createElement('div');
  layer.className = 'absolute inset-0 overflow-hidden';
  parent.appendChild(layer);
  const pool: Span[] = [];

  const ruler = document.createElement('span');
  ruler.style.visibility = 'hidden';
  layer.appendChild(ruler);
  const sizes = new Map<string, readonly [number, number]>();
  const sizeOf = (label: Label): readonly [number, number] => {
    const kind = label.kind ?? 'name';
    const key = `${kind}:${label.text}`;
    let size = sizes.get(key);
    if (!size) {
      ruler.className = `${BASE} ${KINDS[kind]}`;
      ruler.textContent = label.text;
      size = [ruler.offsetWidth, ruler.offsetHeight];
      sizes.set(key, size);
    }
    return size;
  };

  const span = (k: number): Span => {
    while (pool.length <= k) {
      const el = document.createElement('span');
      el.style.opacity = '0';
      layer.appendChild(el);
      let dot: HTMLSpanElement | undefined;
      if (debug) {
        dot = document.createElement('span');
        dot.className =
          'absolute left-0 top-0 size-1.5 -translate-1/2 rounded-full bg-foreground';
        layer.appendChild(dot);
      }
      pool.push({ el, dot, text: '', kind: '', lit: false, shown: false });
    }
    return pool[k]!;
  };

  const write = (s: Span, label: Label, lit: boolean) => {
    const kind = label.kind ?? 'name';
    if (s.text !== label.text || s.kind !== kind) {
      s.text = label.text;
      s.kind = kind;
      s.el.textContent = label.text;
      s.el.className = `${BASE} ${KINDS[kind]} ${debug ? 'outline outline-1 outline-foreground/40' : ''}`;
    }
    if (s.lit !== lit) {
      s.lit = lit;
      if (lit) s.el.dataset.lit = '';
      else delete s.el.dataset.lit;
    }
  };

  return {
    draw(frame: LabelFrame): void {
      const { clock, width, height, aspect, distance, room } = frame;
      const small = room !== undefined;
      const placed: Array<readonly [number, number, number, number]> = [];
      let used = 0;
      for (const { name, pose, formed } of frame.shapes) {
        if (formed < 0.01) continue;
        const m = pose.turn;
        let count = 0;
        const { labels, most } = labelsOf(name);
        for (const label of labels) {
          if (small && (label.kind === 'note' || count >= most)) continue;
          const show = (label.show?.(clock) ?? 1) * formed;
          if (show < 0.01) continue;
          const [x, y, z] =
            typeof label.at === 'function' ? label.at(clock) : label.at;
          const wx =
            pose.center[0] + (m[0]! * x + m[3]! * y + m[6]! * z) * pose.scale;
          const wy =
            pose.center[1] + (m[1]! * x + m[4]! * y + m[7]! * z) * pose.scale;
          const wz =
            pose.center[2] + (m[2]! * x + m[5]! * y + m[8]! * z) * pose.scale;
          const depth = distance - wz;
          if (depth < 0.3) continue;
          const px = ((wx * distance) / (aspect * depth) + 1) * 0.5 * width;
          const py = (1 - (wy * distance) / depth) * 0.5 * height;

          const [w, h] = sizeOf(label);
          const half = [w / 2 + 2, h / 2 + 1] as const;
          if (room && (py - half[1] < room.top || py + half[1] > room.bottom))
            continue;
          const box = [
            px - half[0],
            py - half[1],
            px + half[0],
            py + half[1],
          ] as const;
          if (
            placed.some(
              (b) =>
                box[0] < b[2] &&
                box[2] > b[0] &&
                box[1] < b[3] &&
                box[3] > b[1],
            )
          ) {
            continue;
          }
          placed.push(box);
          const s = span(used);
          write(s, label, label.lit?.(clock) ?? false);
          s.el.style.transform = `translate3d(${(px - w / 2).toFixed(1)}px, ${(py - h / 2).toFixed(1)}px, 0)`;
          s.el.style.opacity = show.toFixed(3);
          if (s.dot) {
            s.dot.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
            s.dot.style.opacity = '1';
          }
          s.shown = true;
          used++;
          count++;
        }
      }
      for (let k = used; k < pool.length; k++) {
        const s = pool[k]!;
        if (!s.shown) continue;
        s.shown = false;
        s.el.style.opacity = '0';
        if (s.dot) s.dot.style.opacity = '0';
      }
    },
    remeasure(): void {
      sizes.clear();
    },
    dispose(): void {
      layer.remove();
    },
  };
}
