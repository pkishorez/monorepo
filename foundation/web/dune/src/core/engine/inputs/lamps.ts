import { hexToRgb } from '../../effect/index.ts';
import { MAX_LAMPS, type Program } from '../gpu/index.ts';

/** An element that casts light on the rest. */
export type Lamp = {
  readonly element: Element;
  /** `#rrggbb`. */
  readonly color: string;
  readonly intensity: number;
  /** How far its light reaches, in CSS px. */
  readonly reach: number;
};

export class Lamps {
  private readonly rects = new Float32Array(MAX_LAMPS * 4);
  private readonly colors = new Float32Array(MAX_LAMPS * 4);
  private readonly reach = new Float32Array(MAX_LAMPS);
  private readonly seen = new Float32Array(MAX_LAMPS * 9 + 1);
  private count = 0;

  read(canvas: HTMLCanvasElement, lamps: Iterable<Lamp> | undefined): boolean {
    this.rects.fill(0);
    this.colors.fill(0);
    this.reach.fill(0);
    let count = 0;
    if (lamps) {
      const box = canvas.getBoundingClientRect();
      for (const lamp of lamps) {
        if (count >= MAX_LAMPS) break;
        if (!lamp.element.checkVisibility({ visibilityProperty: true }))
          continue;
        const r = lamp.element.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        const i = count * 4;
        this.rects.set(
          [
            (r.left + r.width / 2 - box.left) / Math.max(box.width, 1),
            (r.top + r.height / 2 - box.top) / Math.max(box.height, 1),
            r.width / 2,
            r.height / 2,
          ],
          i,
        );
        this.colors.set([...hexToRgb(lamp.color), lamp.intensity], i);
        this.reach[count] = lamp.reach;
        count++;
      }
    }
    this.count = count;
    return this.remember();
  }

  apply(gl: WebGL2RenderingContext, program: Program): void {
    const u = program.uniform;
    gl.uniform4fv(u('u_lamps'), this.rects);
    gl.uniform4fv(u('u_lampColors'), this.colors);
    gl.uniform1fv(u('u_lampReach'), this.reach);
    gl.uniform1i(u('u_lampCount'), this.count);
  }

  private remember(): boolean {
    const { seen, count } = this;
    let changed = seen[0] !== count;
    seen[0] = count;
    for (let i = 0; i < count * 4; i++) {
      const at = 1 + i * 2;
      if (seen[at] !== this.rects[i] || seen[at + 1] !== this.colors[i])
        changed = true;
      seen[at] = this.rects[i]!;
      seen[at + 1] = this.colors[i]!;
    }
    for (let i = 0; i < count; i++) {
      const at = 1 + MAX_LAMPS * 8 + i;
      if (seen[at] !== this.reach[i]) changed = true;
      seen[at] = this.reach[i]!;
    }
    return changed;
  }
}
