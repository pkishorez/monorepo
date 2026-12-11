export const everyFrame = (tick: (now: number) => void): (() => void) => {
  let id = 0;
  const run = (now: number) => {
    id = requestAnimationFrame(run);
    tick(now);
  };
  id = requestAnimationFrame(run);
  return () => cancelAnimationFrame(id);
};

export class Clock {
  time = 0;
  delta = 0;
  paused = false;
  private last = 0;

  elapse(now: number): number {
    const dt = Math.min((now - (this.last || now)) / 1000, 0.1);
    this.last = now;
    return dt;
  }

  advance(dt: number): void {
    if (!this.paused) this.time += dt;
    this.delta = dt;
  }
}
