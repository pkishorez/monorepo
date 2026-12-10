import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { SettingsShape } from './shared/index.ts';

export const init: InitOf<typeof SettingsShape> = ({ account }) => ({
  model: { account, section: 'apps', mcpShown: false },
});

export const updates: UpdatesOf<typeof SettingsShape> = {
  SectionChosen: ({ section }, { model }) => ({
    model: { section, mcpShown: model.mcpShown || section === 'mcp' },
  }),
  AccountChosen: ({ id }) => ({ emit: { _tag: 'AccountChosen', id } }),
  GoogleChosen: () => ({ emit: { _tag: 'GoogleChosen' } }),
  SignOutChosen: () => ({ emit: { _tag: 'SignOutChosen' } }),
  SignOutAllChosen: () => ({ emit: { _tag: 'SignOutAllChosen' } }),
};
