import { useMemo, useSyncExternalStore } from 'react';
import { lineAt, startsOf } from '../../logic/shared/selectors/index.ts';

const HEARD = ['timeupdate', 'seeked', 'loadedmetadata'] as const;

export const SKIP = 10;

type Attached = (video: HTMLVideoElement) => (() => void) | void;

export class Player {
  private element: HTMLVideoElement | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly attached = new Map<Attached, (() => void) | void>();

  readonly attach = (element: HTMLVideoElement | null) => {
    this.element = element;
    if (element === null) return;
    const changed = () => this.listeners.forEach((listener) => listener());
    for (const name of HEARD) element.addEventListener(name, changed);
    for (const run of this.attached.keys())
      this.attached.set(run, run(element));
    changed();
    return () => {
      for (const name of HEARD) element.removeEventListener(name, changed);
      for (const [run, cleanup] of this.attached) {
        cleanup?.();
        this.attached.set(run, undefined);
      }
      if (this.element === element) this.element = null;
    };
  };

  readonly onAttach = (run: Attached) => {
    this.attached.set(
      run,
      this.element === null ? undefined : run(this.element),
    );
    return () => {
      this.attached.get(run)?.();
      this.attached.delete(run);
    };
  };

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly time = () => this.element?.currentTime ?? 0;

  readonly video = () => this.element;

  readonly seek = (seconds: number) => {
    const element = this.element;
    if (element === null) return;
    element.currentTime = seconds;
    element.play().catch(() => {});
  };

  readonly skip = (by: number) => {
    const element = this.element;
    if (element === null) return;
    const end = Number.isFinite(element.duration) ? element.duration : Infinity;
    element.currentTime = Math.min(Math.max(0, element.currentTime + by), end);
  };

  readonly toggle = () => {
    const element = this.element;
    if (element === null) return;
    if (element.paused) element.play().catch(() => {});
    else element.pause();
  };

  readonly pause = () => this.element?.pause();

  readonly playing = () => this.element !== null && !this.element.paused;
}

export const usePlaying = (
  player: Player,
  lines: ReadonlyArray<{ readonly start: number }>,
) =>
  useSyncExternalStore(
    player.subscribe,
    () => lineAt(lines, player.time()),
    () => -1,
  );

export const usePlayingAt = (
  player: Player,
  moments: ReadonlyArray<{ readonly at: number }>,
) =>
  usePlaying(
    player,
    useMemo(() => startsOf(moments), [moments]),
  );
