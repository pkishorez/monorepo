import versions from './versions.json' with { type: 'json' };

export { CloudUiForAppUi, HANDSHAKE, KeptFile, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type {
  AppComputer,
  AppServer,
  FileName,
  Pattern,
  SafeArea,
} from './contract.ts';
