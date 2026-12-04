import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ListedProjects } from '../../logic/shared/index.ts';
import {
  FolderBrowser,
  FolderBrowserView,
} from './children/actor-folder-browser/index.ts';
import {
  browserPropsOf,
  browsingOf,
  init,
  keysOf,
  ProjectPickerShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const ProjectPicker = ProjectPickerShape.build({
  init,
  on: updates,
  data: { projects: ListedProjects.follow(keysOf) },
  children: {
    browser: Actor.child(FolderBrowser, {
      each: browsingOf,
      input: (_, key) => ({ key }),
      props: browserPropsOf,
      emits: {
        Opened: ({ key, project }) => ({
          _tag: 'ProjectChosen',
          key,
          project,
        }),
        WentBack: () => ({ _tag: 'BrowseClosed' }),
      },
    }),
  },
});

export const ProjectPickerView = View.make(ProjectPicker, (self) => (
  <Body
    {...self}
    browser={self.children.browser.map((each) => (
      <FolderBrowserView key={each.key} instance={each} />
    ))}
  />
));
