import type { Account } from '../../pages/api/index.ts';

interface Choice {
  readonly accounts: ReadonlyArray<Account>;
  readonly active: string | null;
  readonly chosen: string | null;
  readonly overrode?: boolean;
}

export const approving = (choice: Choice, hint?: string) => {
  const hinted = hint
    ? choice.accounts.find(
        (account) => account.email.toLowerCase() === hint.toLowerCase(),
      )
    : undefined;
  const chosen =
    choice.accounts.find((account) => account.id === choice.chosen) ??
    hinted ??
    choice.accounts.find((account) => account.id === choice.active) ??
    choice.accounts[0];
  return {
    chosen,
    missing: hint && !hinted && !choice.overrode ? hint : undefined,
  };
};
