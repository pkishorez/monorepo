import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { keyOf } from '@kestack/connect-plugin/ui';
import { SessionPage } from '../logic/shared/index.ts';
import { Session, SessionView } from './actor-session/index.ts';

export const SessionPageLive = SessionPage.build({
  children: {
    session: Actor.child(Session, {
      input: ({ props }) => ({
        key: keyOf(props.params),
        session: props.params.session,
        sent: props.query.sent ?? null,
      }),
    }),
  },
});

export const SessionPageView = View.make(SessionPageLive, ({ children }) => (
  <SessionView instance={children.session} />
));
