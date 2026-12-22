import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChosenPreferences,
  KabukiSessions,
  Preferences,
  preference,
} from '../../replica/index.js';

export const FoldedApps = preference(
  'sidebar-folded-apps',
  Schema.Array(Schema.String),
  [],
);

export const KabukiAppsShape = Actor.define('KabukiApps', {
  description:
    'The Kabuki apps open now, as a tree in the Sidebar: each app, folded or open as this device keeps it, and its Kabuki Sessions',
  requires: [
    ...Replica.requires(KabukiSessions, ChosenPreferences, Preferences),
  ],
  data: {
    sessions: KabukiSessions.data,
    preferences: ChosenPreferences.data,
  },
  message: {
    AppFolded: Schema.Struct({
      app: Schema.String.annotate({ examples: ['shop', 'hybrid'] }),
    }).annotate({
      title: 'Fold or unfold an app',
      description:
        'Hides or shows the Kabuki Sessions of one app in the Sidebar, and keeps that on this device',
    }),
  },
});
