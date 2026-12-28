import { Effect } from 'effect';
import { Refused } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { Computers } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';

export const refused = ({ message }: { readonly message: string }) =>
  new Refused({ why: message });

export const releasedAt = (build: {
  readonly server: string;
  readonly ui: string;
}) =>
  Effect.flatMap(Releases, (releases) => releases.releasedAt(build)).pipe(
    Effect.map((at) => (at === null ? {} : { releasedAt: at })),
  );

export const onRelease = (user: string) =>
  Effect.flatMap(Releases, ({ current }) => current(user)).pipe(
    Effect.filterOrFail(
      (release) => release !== null,
      () => new Refused({ why: 'Connect a Computer first.' }),
    ),
  );

export const appsAdded = (user: string) =>
  Effect.gen(function* () {
    const computers = yield* (yield* Computers).list(user);
    const apps = computers
      .flatMap((computer) => computer.apps)
      .filter(({ local }) => local === null);
    return {
      added: [...new Set(apps.map(({ id }) => id))],
      running: [
        ...new Set(
          apps.filter(({ state }) => state === 'Running').map(({ id }) => id),
        ),
      ],
    };
  });
