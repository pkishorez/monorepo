import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  DialAsked,
  Link as Told,
} from '../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';

export const LinkShape = Actor.define('Link', {
  description:
    'Whether DevTools sees the app, under which name, and taking the name back from another tab or using a new one',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: { link: Told, problem: Schema.NullOr(Schema.String) },
  message: {
    Heard: { link: Told },
    Failed: { problem: Schema.String },
    TookOver: Schema.Struct({}).annotate({
      title: 'Take the name over',
      description:
        'Connects this tab to DevTools under its name, and stops the other tab that holds it',
    }),
    Renamed: Schema.Struct({}).annotate({
      title: 'Use a new name',
      description: 'Connects this tab to DevTools under a new readable name',
    }),
    Retried: Schema.Struct({}).annotate({
      title: 'Retry',
      description: 'Dials DevTools again now, without waiting',
    }),
    Moved: DialAsked.annotate({
      title: 'Change URL',
      description:
        'Dials DevTools at this URL, with this token, and keeps both for this app; with no URL, dials the default',
    }),
  },
});

export type Status = (typeof Told.Type)['status'];
