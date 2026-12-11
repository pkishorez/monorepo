export interface ComputerUsage {
  readonly computer: string;
  readonly rows: number;
  readonly rowBytes: number;
  readonly fileBytes: number;
}

export interface AccountUsage {
  readonly account: string;
  readonly ownBytes: number;
  readonly computers: ReadonlyArray<ComputerUsage>;
}

export interface Usage {
  readonly accounts: ReadonlyArray<AccountUsage>;
  readonly deviceBytes: number;
}

export const usageBytes = (usage: Usage): number =>
  usage.accounts.reduce(
    (sum, account) => sum + accountBytes(account),
    usage.deviceBytes,
  );

export const accountBytes = (account: AccountUsage): number =>
  account.computers.reduce(
    (sum, computer) => sum + computer.rowBytes + computer.fileBytes,
    account.ownBytes,
  );
