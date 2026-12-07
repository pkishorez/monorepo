/*
 * What a reload finds as it was left, kept on this device: the app's
 * settings, where each Video was watched, and a link not yet made.
 */
export {
  ENDING,
  Keep,
  keeper,
  resumeAt,
  speedOf,
  STARTING,
  useSettings,
} from './kept.ts';
export { throttled } from './store.ts';

export type { Layout, Settings, Watched } from './kept.ts';
