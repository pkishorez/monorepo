import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { ProfilePage } from '../logic/shared/index.ts';
import { Profile, ProfileView } from './actor-profile/index.ts';

export const ProfilePageLive = ProfilePage.build({
  children: {
    profile: Actor.child(Profile, {
      key: ({ props }) => props.params.handle,
      input: ({ props }) => ({ handle: props.params.handle.slice(1) }),
    }),
  },
});

export const ProfilePageView = View.make(ProfilePageLive, ({ children }) => (
  <ProfileView instance={children.profile} />
));
