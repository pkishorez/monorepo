import type { Connections, Known } from '../../../../../shared/index.ts';
import { CONNECT, releaseOf } from '../../../shared/index.ts';
import type { AppRelease, WaitingUpdate } from '../../../shared/index.ts';

interface Page extends Known {
  readonly state: { readonly _tag: 'Still' | 'Reloading' };
  readonly props: {
    readonly connections: Connections;
    readonly updates: ReadonlyArray<WaitingUpdate>;
  };
}

export const connectRelease = (page: Page): AppRelease => {
  const { connections, updates } = page.props;
  const release = releaseOf(page, connections, updates, CONNECT);
  return {
    ...release,
    check: {
      isChecking:
        page.state._tag === 'Reloading' || release.check?.isChecking === true,
      problem: release.check?.problem ?? null,
    },
  };
};
