import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { SettingsShape } from './shared/index.ts';

export const init: InitOf<typeof SettingsShape> = ({ account }) => ({
  model: { account, place: null },
});

export const updates: UpdatesOf<typeof SettingsShape> = {
  PlaceChosen: ({ place }) => ({ model: { place } }),
  PlaceLeft: () => ({ model: { place: null } }),
  AccountChosen: ({ id }) => ({ emit: { _tag: 'AccountChosen', id } }),
  GoogleChosen: () => ({ emit: { _tag: 'GoogleChosen' } }),
  SignOutChosen: () => ({ emit: { _tag: 'SignOutChosen' } }),
  SignOutAllChosen: () => ({ emit: { _tag: 'SignOutAllChosen' } }),
};
