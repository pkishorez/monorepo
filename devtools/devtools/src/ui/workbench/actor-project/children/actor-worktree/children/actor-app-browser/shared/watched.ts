import type { ReplicaResult } from '@kestack/replica-toolkit';
import { sessionsIn } from '../../../../../../../replica/index.js';
import type { SessionsRead } from '../../../../../../../replica/index.js';
import { rowsIn } from '../../../../../../replica/index.js';
import type { WorkbenchBrowser } from '../../../../../../replica/index.js';

interface Seen {
  readonly props: {
    readonly project: string;
    readonly worktree: string;
    readonly instance: string;
    readonly browser: string;
  };
  readonly data: {
    readonly browsers: {
      readonly value: ReplicaResult<ReadonlyArray<WorkbenchBrowser>>;
    };
  };
}

export const watchedBrowser = ({
  props,
  data,
}: Seen): WorkbenchBrowser | null =>
  rowsIn(data.browsers.value).find(
    ({ project, worktree, instance, number }) =>
      project === props.project &&
      worktree === props.worktree &&
      instance === props.instance &&
      `${number}` === props.browser,
  ) ?? null;

export const hasFlows = (
  {
    data,
  }: {
    readonly data: { readonly sessions: { readonly value: SessionsRead } };
  },
  name: string,
) =>
  sessionsIn(data.sessions.value).some(
    (session) =>
      session.name === name &&
      session.status === 'Connected' &&
      session.isOnFakes,
  );
