import { View } from '@kestack/kabuki/react';
import { AuthorPageLive, AuthorPageView } from './author/page.tsx';
import { EnvelopePageLive, EnvelopePageView } from './envelope/page.tsx';
import { ProfilePageLive, ProfilePageView } from './profile/page.tsx';
import { updates } from './logic/index.ts';
import { JustInCaseShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const JustInCase = JustInCaseShape.build({
  on: updates,
  pages: {
    Author: AuthorPageLive,
    Envelope: EnvelopePageLive,
    Profile: ProfilePageLive,
  },
});

export const JustInCaseView = View.make(JustInCase, (self) => (
  <Body
    {...self}
    author={
      self.children.Author ? (
        <AuthorPageView instance={self.children.Author} />
      ) : null
    }
    envelope={
      self.children.Envelope ? (
        <EnvelopePageView instance={self.children.Envelope} />
      ) : null
    }
    profile={
      self.children.Profile ? (
        <ProfilePageView instance={self.children.Profile} />
      ) : null
    }
  />
));
