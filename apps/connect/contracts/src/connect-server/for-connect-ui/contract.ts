import { AppDataCalls } from './app-data.ts';
import { AppsCalls } from './apps.ts';
import { CloudCalls } from './cloud.ts';

export const PATH = '/rpc/for-connect-ui';

export const ConnectServerForConnectUi = AppsCalls.merge(
  AppDataCalls,
  CloudCalls,
);
