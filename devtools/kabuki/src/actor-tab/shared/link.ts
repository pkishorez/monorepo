import type { InstanceOf } from '@kestack/kabuki/types';
import type { Link } from '../../server/rpc/session/contract/index.ts';
import type { TabShape } from '../shape.ts';

const REFUSED = {
  PageOlder:
    'This page’s DevTools is older than the DevTools server: reload the page, or update @kestack/devtools-kabuki.',
  PageNewer:
    'This page’s DevTools is newer than the DevTools server: update DevTools.',
} as const;

const STATUS = {
  Off: 'Off',
  Choosing: 'Looking',
  SwitchedOff: 'SwitchedOff',
  Looking: 'Looking',
  Connected: 'Connected',
  Unreachable: 'Unreachable',
  Refused: 'Refused',
  Taken: 'Taken',
  TakenOver: 'TakenOver',
} as const satisfies Record<string, Link['status']>;

export const linkNow = ({
  state,
  model,
}: InstanceOf<typeof TabShape>): Link => {
  const dialing = state._tag !== 'Off' && state._tag !== 'SwitchedOff';
  return {
    status: STATUS[state._tag],
    name: dialing && model.name !== '' ? model.name : null,
    devtools: state._tag === 'Connected' ? state.devtools : null,
    url: dialing && state._tag !== 'Choosing' ? model.url : null,
    reason: state._tag === 'Refused' ? REFUSED[state.why] : null,
  };
};
