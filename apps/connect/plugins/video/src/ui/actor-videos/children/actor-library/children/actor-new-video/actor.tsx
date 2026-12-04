import { View } from '@kestack/kabuki/react';
import { DevicePrefs } from '../../../../logic/shared/index.ts';
import { init, NewVideoShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const NewVideo = NewVideoShape.build({
  init,
  on: updates,
  data: { prefs: DevicePrefs.follow(() => ({})) },
});

export const NewVideoView = View.make(NewVideo, (self) => <Body {...self} />);
