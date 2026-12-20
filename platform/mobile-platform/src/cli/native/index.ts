export {
  checkAndroidManifest,
  checkCapacitorDeps,
  checkIosPlist,
  collectNativeRequirements,
  NativeProjectError,
  patchAndroidManifest,
  patchIosPlist,
  stampAndroid,
  stampIos,
} from './native.ts';

export type {
  CollectedNativeRequirements,
  RequiredPermission,
  RequiredPlistKey,
} from './native.ts';
