export {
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
} from './content/index.ts';
export {
  AppLive,
  DemoLive,
  DocLive,
  DuneLive,
  HomeLive,
  KabukiLive,
  SnakeRecordLive,
  StageDemoLive,
  StdToolkitDocLive,
  StdToolkitLive,
  TodosDemoLive,
  WebPlatformDocLive,
  WebPlatformLive,
  router,
} from './pages/index.ts';

export type {
  Contents,
  Doc,
  FullScreen,
  Group,
  KabukiSlug,
  Package,
  Section,
  Shelf,
  StdToolkitSlug,
  WebPlatformSlug,
} from './content/index.ts';
export type { Route } from './pages/index.ts';
