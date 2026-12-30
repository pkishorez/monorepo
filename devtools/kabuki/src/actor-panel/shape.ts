import { Actor } from '@kestack/kabuki';
import { Speed } from '../actor-overlay/shared/index.ts';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';

export const PanelShape = Actor.define('Panel', {
  description: 'The Inspector where a page puts it, always awake',
  requires: [KabukiSession],
  model: { speed: Speed },
  message: { SpeedPicked: { speed: Speed } },
});
