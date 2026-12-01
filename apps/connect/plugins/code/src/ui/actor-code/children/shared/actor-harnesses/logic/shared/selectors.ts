import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Found,
  type HarnessCard,
  HARNESS_NAMES,
} from '@kestack/connect-plugin-code/api';
import type { Tone } from '../../../../../logic/shared/index.ts';
import type { HarnessesShape } from './shape.ts';

type Data = InstanceOf<typeof HarnessesShape>;

export const anyEnabledOf = ({ model }: Data) =>
  model.cards === null ? null : model.cards.some((card) => card.enabled);

export const isReading = ({ model }: Data) =>
  model.cards === null && model.unlisted === null;

export const nameOf = (card: HarnessCard) => HARNESS_NAMES[card.harness];

export const toneOfFound = (found: Found, enabled: boolean): Tone => {
  switch (found._tag) {
    case 'Checking':
      return 'busy';
    case 'Ready':
      return enabled ? 'ready' : 'idle';
    case 'Failed':
      return 'failed';
    default:
      return 'idle';
  }
};

export const lineOf = (card: HarnessCard) => {
  const found = card.found;
  switch (found._tag) {
    case 'Checking':
      return 'Looking for it…';
    case 'Ready': {
      const version = found.version === null ? '' : ` · ${found.version}`;
      return `${card.enabled ? 'Enabled' : 'Found and signed in'}${version}`;
    }
    case 'SignedOut':
      return 'Found, but not signed in.';
    case 'Missing':
      return 'Not installed.';
    case 'Failed':
      return found.why;
  }
};

export const commandOf = (found: Found) =>
  found._tag === 'SignedOut' ? found.signIn : null;

export const hintOf = (found: Found) =>
  found._tag === 'Missing' ? found.install : null;

export const actionOf = (card: HarnessCard) =>
  card.enabled ? 'enabled' : card.found._tag === 'Ready' ? 'enable' : null;
