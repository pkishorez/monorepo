import { Context } from 'effect';
import type {
  Accounts as SignedInAccounts,
  AccountsState as SignedInState,
} from '@kestack/auth-toolkit/client';

export class Accounts extends Context.Service<
  Accounts,
  Context.Service.Shape<typeof SignedInAccounts>
>()('Device/service/Accounts') {}

export type AccountsState = SignedInState;
