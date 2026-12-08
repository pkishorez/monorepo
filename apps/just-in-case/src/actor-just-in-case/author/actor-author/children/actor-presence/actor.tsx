import { View } from '@kestack/kabuki/react';
import { data, init, updates } from './logic/index.ts';
import { PresenceShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Presence = PresenceShape.build({ init, on: updates, data });

export const PresenceView = View.make(Presence, (self) => <Body {...self} />);
