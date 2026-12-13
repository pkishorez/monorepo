export { AppLive } from './app.ts';
export { DuneDocLive, DuneLive } from './dune.ts';
export { HomeLive } from './home.ts';
export {
  DemoLive,
  DocLive,
  KabukiLive,
  SnakeRecordLive,
  StageDemoLive,
  TodosDemoLive,
} from './kabuki/index.ts';
export { router } from './routes.ts';
export {
  DUNE_CONTENTS,
  KABUKI_CONTENTS,
  MONOREPO,
  NAME,
  PACKAGES,
  SHELVES,
  STD_TOOLKIT_CONTENTS,
  WEB_PLATFORM_CONTENTS,
  about,
  anchor,
  contents,
  packageOf,
  shelved,
} from './shared/content/index.ts';
export { StdToolkitDocLive, StdToolkitLive } from './std-toolkit/index.ts';
export {
  EXAMPLES,
  ExampleLive,
  WebPlatformDocLive,
  WebPlatformLive,
} from './web-platform/index.ts';

export type {
  Contents,
  Doc,
  DuneSlug,
  FullScreen,
  Group,
  KabukiSlug,
  Package,
  Section,
  Shelf,
  StdToolkitSlug,
  WebPlatformSlug,
} from './shared/content/index.ts';
export type { Route } from './routes.ts';
