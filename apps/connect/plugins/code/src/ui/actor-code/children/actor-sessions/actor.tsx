import { View } from '@kestack/kabuki/react';
import {
  DevicePrefs,
  init,
  ListedSessions,
  SessionsShape,
  updates,
  workers,
} from './logic/index.ts';
import { ListedProjects } from '../../logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Sessions = SessionsShape.build({
  init,
  on: updates,
  workers,
  data: {
    sessions: ListedSessions.follow(({ props }) => ({ keys: props.keys })),
    projects: ListedProjects.follow(({ props }) => ({ keys: props.keys })),
    prefs: DevicePrefs.follow(() => ({})),
  },
});

export const SessionsView = View.make(Sessions, (self) => <Body {...self} />);
