import type {
  WorkbenchApp,
  WorkbenchInstance,
} from '../../../../../../replica/index.js';
import type { Summary } from '../../../../../shared/index.js';
import {
  instanceStatus,
  instanceTitle,
  placeIn,
} from '../../../shared/index.js';

export interface Shown extends Pick<Summary, 'tone' | 'text'> {
  readonly title: string;
  readonly branch: string;
  readonly app: WorkbenchApp;
  readonly instance: WorkbenchInstance;
  readonly address: string | null;
}

export const shownInstance = (
  self: Parameters<typeof placeIn>[0] & {
    readonly props: { readonly instance: string };
  },
): Shown | null => {
  const place = placeIn(self);
  const { apps, instances, project, worktree } = place;
  const instance = instances.find(({ name }) => name === self.props.instance);
  const app = apps.find(({ name }) => name === instance?.app);
  if (instance === undefined || app === undefined) return null;
  return {
    ...instanceStatus(place, instance),
    title: instanceTitle(app, instance),
    branch: place.branch,
    app,
    instance,
    address: app.serves
      ? `${[app.name, app.group, worktree, project].filter((part) => part !== null).join('.')}.kishore.computer`
      : null,
  };
};
