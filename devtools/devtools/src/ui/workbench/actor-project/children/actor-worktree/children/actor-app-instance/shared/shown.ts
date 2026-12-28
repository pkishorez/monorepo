import { isUp, rowsIn } from '../../../../../../replica/index.js';
import type {
  Asked,
  WorkbenchApp,
  WorkbenchInstance,
} from '../../../../../../replica/index.js';
import type { Summary } from '../../../../../shared/index.js';
import {
  instanceStatus,
  instanceTitle,
  missingApps,
  placeIn,
} from '../../../shared/index.js';

type Seen = Parameters<typeof placeIn>[0] & {
  readonly props: { readonly instance: string };
};

export interface Shown extends Pick<Summary, 'tone' | 'text'> {
  readonly title: string;
  readonly worktree: string;
  readonly app: WorkbenchApp;
  readonly instance: WorkbenchInstance;
  readonly address: string | null;
  readonly missing: string | null;
  readonly isWebApp: boolean;
  readonly hasBuild: boolean;
}

export const shownInstance = (self: Seen): Shown | null => {
  const place = placeIn(self);
  const instance = place.instances.find(
    ({ name }) => name === self.props.instance,
  );
  const app = place.apps.find(({ id }) => id === instance?.app);
  if (instance === undefined || app === undefined) return null;
  const way = app.ways.find(({ name }) => name === instance.way);
  return {
    ...instanceStatus(place, instance),
    title: instanceTitle(app, instance),
    worktree: place.title,
    app,
    instance,
    address: instance.address ?? way?.address ?? null,
    missing: missingApps(place, instance),
    isWebApp: way?.isWebApp ?? false,
    hasBuild: way?.hasBuild ?? false,
  };
};

export const shownWay = (self: Seen) =>
  shownInstance(self)?.instance.way ?? 'default';

const wayIn = (self: Seen, way: string) =>
  shownInstance(self)?.app.ways.find(({ name }) => name === way);

export const missingSecrets = (self: Seen, way: string) =>
  wayIn(self, way)?.missingSecrets ?? [];

export const holderOfAddress = (
  self: Seen,
  way: string,
): WorkbenchInstance | null => {
  const address = wayIn(self, way)?.address ?? null;
  const { project, worktree } = self.props;
  return address === null
    ? null
    : (rowsIn(self.data.instances.value).find(
        (other) =>
          other.address === address &&
          isUp(other) &&
          (other.project !== project || other.worktree !== worktree),
      ) ?? null);
};

export const startedAs = (self: Seen, way: string): Asked => {
  const instance = shownInstance(self)?.instance;
  return instance === undefined || instance.way === way
    ? { _tag: 'Instance', name: self.props.instance }
    : { _tag: 'App', app: instance.app, way };
};
