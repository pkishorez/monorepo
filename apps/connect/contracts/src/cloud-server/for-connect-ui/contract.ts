import { RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';
import { AppsCalls } from './apps.ts';
import { ComputersCalls } from './computers.ts';
import { FavouritesCalls } from './favourites.ts';
import { LocalAppsCalls } from './local-apps.ts';
import { ReleaseCalls } from './release.ts';

export const PATH = '/rpc/for-connect-ui';

export const CloudServerForConnectUi = RpcGroup.make(
  AboutCall.pipe(Authz.public),
).merge(
  ComputersCalls,
  AppsCalls,
  LocalAppsCalls,
  ReleaseCalls,
  FavouritesCalls,
);
