import { View } from '@kestack/kabuki/react';
import {
  ChosenPreferences,
  KabukiSessions,
  Preferences,
} from '../../replica/index.js';
import { FoldedApps, KabukiAppsShape } from './shape.js';
import { Body } from './view/index.js';

export const KabukiApps = KabukiAppsShape.build({
  on: {
    AppFolded: ({ app }, { data }) => {
      const folded = FoldedApps.chosen(data.preferences.value);
      return {
        command: Preferences.upsert([
          FoldedApps.row(
            folded.includes(app)
              ? folded.filter((each) => each !== app)
              : [...folded, app],
          ),
        ]),
      };
    },
  },
  data: {
    sessions: KabukiSessions.read(() => ({})),
    preferences: ChosenPreferences.read(() => ({})),
  },
});

export const KabukiAppsView = View.make(KabukiApps, (self) => (
  <Body {...self} />
));
