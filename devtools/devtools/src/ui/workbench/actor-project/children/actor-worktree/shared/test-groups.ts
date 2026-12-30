import { fakeAppsIn } from './fakes.js';
import { appGroups } from './place.js';
import type { Place } from './place.js';
import { testsIn } from './tests.js';
import type { Test } from './tests.js';

type Seen = Parameters<typeof testsIn>[0] & Parameters<typeof fakeAppsIn>[0];

export interface TestGroup {
  readonly name: string;
  readonly tests: ReadonlyArray<Test>;
  readonly onFakes: number;
}

const groupsWithTests = ({ data }: Seen): ReadonlyArray<string> => {
  const { value } = data.scenarios;
  return value._tag === 'Pending'
    ? []
    : (value.value?.scenarios ?? []).map(({ group }) => group);
};

export const testGroups = (
  seen: Seen,
  place: Place,
): ReadonlyArray<TestGroup> =>
  [
    ...new Set([
      ...groupsWithTests(seen),
      ...appGroups(place).flatMap(({ name }) => name ?? []),
    ]),
  ]
    .map((name) => ({
      name,
      tests: testsIn(seen, name),
      onFakes: fakeAppsIn(seen, place, name).length,
    }))
    .filter(({ tests, onFakes }) => tests.length + onFakes > 0);
