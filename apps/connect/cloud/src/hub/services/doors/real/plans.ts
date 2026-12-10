import type { Tidy } from '@kestack/connect-protocol/forward';

export interface Door {
  readonly plugin: string;
  readonly accounts: ReadonlyArray<string>;
  readonly owed: ReadonlyArray<Tidy>;
  readonly sent: ReadonlyArray<Tidy>;
}

export type Known = ReadonlyArray<Door>;

const slotOf = (plan: Tidy) => (plan._tag === 'Accounts' ? '' : plan.account);

const same = (one: Tidy, other: Tidy) =>
  JSON.stringify(one) === JSON.stringify(other);

const sorted = (ids: ReadonlyArray<string>) => [...new Set(ids)].sort();

const owing = (door: Door, plan: Tidy): Door => ({
  ...door,
  owed: [...door.owed.filter((each) => slotOf(each) !== slotOf(plan)), plan],
});

const each = (
  doors: Known,
  plugin: string,
  change: (door: Door) => Door | null,
): Known =>
  doors.flatMap((door) => {
    if (door.plugin !== plugin) return [door];
    const changed = change(door);
    return changed === null ? [] : [changed];
  });

export const knownTo = (doors: Known, account: string) =>
  doors
    .filter(({ accounts }) => accounts.includes(account))
    .map(({ plugin }) => plugin)
    .sort();

export const opened = (
  doors: Known,
  plugin: string,
  account: string,
): Known => {
  const found = doors.find((door) => door.plugin === plugin) ?? {
    plugin,
    accounts: [],
    owed: [],
    sent: [],
  };
  const door: Door = {
    ...found,
    accounts: sorted([...found.accounts, account]),
    owed: found.owed.map((plan) =>
      plan._tag === 'Accounts' && !plan.keep.includes(account)
        ? { ...plan, keep: sorted([...plan.keep, account]) }
        : plan,
    ),
  };
  return [...doors.filter((each) => each.plugin !== plugin), door];
};

export const keepAccounts = (doors: Known, keep: ReadonlyArray<string>) =>
  doors.map((door) =>
    door.accounts.every((account) => keep.includes(account))
      ? door
      : owing(
          {
            ...door,
            owed: door.owed.filter(
              (plan) => plan._tag === 'Accounts' || keep.includes(plan.account),
            ),
          },
          {
            _tag: 'Accounts',
            keep: sorted(door.accounts.filter((id) => keep.includes(id))),
          },
        ),
  );

export const keepComputers = (
  doors: Known,
  plugin: string,
  account: string,
  keep: ReadonlyArray<string>,
): Known => {
  const plan: Tidy = { _tag: 'Computers', account, keep: sorted(keep) };
  return each(doors, plugin, (door) => {
    if (!door.accounts.includes(account)) return door;
    const inSlot = (plans: ReadonlyArray<Tidy>) =>
      plans.find((each) => slotOf(each) === account);
    const owed = inSlot(door.owed);
    const sent = inSlot(door.sent);
    if (owed !== undefined && same(owed, plan)) return door;
    if (sent !== undefined && same(sent, plan))
      return { ...door, owed: door.owed.filter((each) => each !== owed) };
    return owing(door, plan);
  });
};

export const delivered = (doors: Known, plugin: string, plan: Tidy): Known =>
  each(doors, plugin, (door) => {
    const owed = door.owed.filter((each) => !same(each, plan));
    if (plan._tag === 'Computers')
      return {
        ...door,
        owed,
        sent: [
          ...door.sent.filter((each) => slotOf(each) !== plan.account),
          plan,
        ],
      };
    const accounts = door.accounts.filter(
      (id) =>
        plan.keep.includes(id) ||
        owed.some((each) => each._tag === 'Accounts' && each.keep.includes(id)),
    );
    return accounts.length === 0 && owed.length === 0
      ? null
      : {
          plugin: door.plugin,
          accounts,
          owed,
          sent: door.sent.filter((each) => accounts.includes(slotOf(each))),
        };
  });
