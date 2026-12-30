import type { Account } from '../../../../../../../shared/index.ts';

export const MAX_ACCOUNTS = 5;

export const hasRoom = (accounts: ReadonlyArray<Account>) =>
  accounts.length < MAX_ACCOUNTS;

export const nameOf = ({ name, email }: Account) => name || email;
