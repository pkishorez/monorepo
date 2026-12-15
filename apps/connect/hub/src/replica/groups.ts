import { Replica } from '@kestack/replica-toolkit';

export const RootGroup = Replica.root();

export const AccountGroup = RootGroup.child('account');

export const ComputerGroup = AccountGroup.child('computer');

export const accountsOf = (
  paths: ReadonlyArray<string>,
): ReadonlyArray<string> =>
  [
    ...new Set(
      paths.flatMap((path) => {
        const [group, account] = path.split('/');
        return group === 'account' && account !== undefined
          ? [decodeURIComponent(account)]
          : [];
      }),
    ),
  ].sort();
