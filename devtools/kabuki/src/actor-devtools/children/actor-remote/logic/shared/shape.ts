import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Link } from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';

export const RemoteShape = Actor.define('Remote', {
  description:
    'Whether DevTools can see and control this app from elsewhere, and where to open it',
  requires: [KabukiSession],
  props: { awake: Schema.Boolean },
  model: { link: Link },
  message: { Heard: { link: Link } },
});
