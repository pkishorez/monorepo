// How a person drives the app: what the device can be driven by, and touch
// gestures. The gestures are @kestack/use-gesture's, passed through so
// imports from here keep working; their types come from
// @kestack/use-gesture/types.
export {
  GestureProvider,
  GestureZone,
  usePullToRefresh,
  useGesture,
  useSidebar,
  useSwipe,
} from '@kestack/use-gesture';
export { DEVICE_SCRIPT, useDevice } from './device/index.ts';

export type { Device } from './device/index.ts';
