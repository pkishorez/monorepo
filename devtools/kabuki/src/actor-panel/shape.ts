import { Actor } from '@kestack/kabuki';
import { KabukiSession } from '../services/kabuki-session/contract/index.ts';

export const PanelShape = Actor.define('Panel', {
  description: 'The Inspector where a page puts it, always awake',
  requires: [KabukiSession],
});
