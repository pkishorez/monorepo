export * from '@kestack/connect-cloud-contract/forward';
export {
  Caller,
  encodedPath,
  FilePath,
  isFilePath,
  isPluginName,
  LinkAsked,
  LinkGiven,
} from '@kestack/connect-plugin-contract/shared';
export {
  ABOUT_QUERY,
  allowsOrigin,
  BUNDLE_PATH,
  connectHost,
  DoorComputer,
  DoorRelease,
  DoorSession,
  FILE_LINK_PREFIX,
  LINK_PATH,
  pageHost,
  pageOfHost,
  pageOrigin,
  placeOfConnect,
  samePlace,
  SESSION_PATH,
  UI_LOADED_ATTRIBUTE,
  UI_SERVED_ATTRIBUTE,
  UI_UPDATE_ATTRIBUTE,
  UI_VERSION_HEADER,
  UiUpdate,
} from '../legacy/index.js';
export type { PageAt } from '../legacy/index.js';
