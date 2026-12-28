export { askTool, askTools, mcpRoute } from '@kestack/connect-contracts/mcp';
export { CONNECT } from '@kestack/connect-contracts/connect';
export {
  ConnectServerForAppServer,
  PATH as SETUP_PATH,
  TOOLS_PATH,
} from '@kestack/connect-contracts/connect-server/for-app-server';
export {
  AppRelease,
  AppUpdate,
  COMPUTER_GROUP,
  ConnectUiForAppUi,
  HANDSHAKE,
  KeptFile,
  Refused as ConnectRefused,
  REVISION as APP_UI_REVISION,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
export type { Setup } from '@kestack/connect-contracts/connect-server/for-app-server';
export type {
  AppComputer,
  AppServer,
  FileName,
  Pattern,
  SafeArea,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
