import type { BakedShape, Baking } from './bake.worker.ts';
import type { Log } from './debug.ts';
import { bake } from './shapes/index.ts';
import type { Baked, ShapeName } from './shapes/index.ts';

const FIRST_SHAPE_WITHIN_MS = 1500;
const NEXT_SHAPE_WITHIN_MS = 4000;

export function startBaking(
  count: number,
  names: readonly ShapeName[],
  ready: (index: number, shape: Baked) => void,
  log: Log,
): () => void {
  const done = new Set<number>();
  let stopped = false;
  let timer = 0;
  let watchdog = 0;
  let worker: Worker | undefined;

  const take = (index: number, shape: Baked) => {
    if (stopped || done.has(index)) return;
    done.add(index);
    log.debug(`shape ${names[index]} ready (${done.size}/${names.length})`);
    ready(index, shape);
  };

  const bakeHere = () => {
    if (stopped) return;
    const next = names.findIndex((_, index) => !done.has(index));
    if (next < 0) return;
    take(next, bake(names[next]!, count));
    timer = window.setTimeout(bakeHere, 16);
  };

  let fell = false;
  const fallBack = (why: string) => {
    window.clearTimeout(watchdog);
    worker?.terminate();
    worker = undefined;
    if (fell || stopped) return;
    fell = true;
    log.warn(`bake worker ${why}; baking on the main thread`);
    bakeHere();
  };
  const watch = (ms: number) => {
    window.clearTimeout(watchdog);
    if (done.size < names.length)
      watchdog = window.setTimeout(
        () => fallBack(`sent nothing for ${ms} ms`),
        ms,
      );
  };

  try {
    worker = new Worker(new URL('./bake.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (e: MessageEvent<BakedShape>) => {
      take(e.data.index, { pos: e.data.pos, aux: e.data.aux });
      watch(NEXT_SHAPE_WITHIN_MS);
    };
    worker.onerror = (e) => {
      log.error(
        'bake worker error:',
        e.message || '(no message: it likely failed to load)',
        e.filename ?? '',
      );
      fallBack('failed to load or threw');
    };
    worker.onmessageerror = () =>
      fallBack('sent a shape that could not be read');
    const job: Baking = { count, names };
    worker.postMessage(job);
    log.debug('bake worker started for', names.join(', '));
    watch(FIRST_SHAPE_WITHIN_MS);
  } catch (e) {
    log.error('bake worker could not start:', e);
    fallBack('could not start');
  }

  return () => {
    stopped = true;
    worker?.terminate();
    window.clearTimeout(timer);
    window.clearTimeout(watchdog);
  };
}
