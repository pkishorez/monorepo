import { View } from '@kestack/kabuki/react';
import { HapticsOn, ReduceMotion } from '../../../../../../../replica/index.ts';
import { changeAccounts } from './effects.ts';
import { SettingsShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Settings = SettingsShape.build({
  data: { haptics: HapticsOn.read(), reduceMotion: ReduceMotion.read() },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    HapticsSwitched: ({ isOn }) => ({ command: HapticsOn.set(isOn) }),
    ReduceMotionSwitched: ({ isOn }) => ({
      command: ReduceMotion.set(isOn ? 'on' : 'off'),
    }),
    AccountAsked: ({ ask }) => ({
      command: changeAccounts({ ask }),
      emit: { _tag: 'Went', to: { _tag: 'Computers' } },
    }),
    ReloadAsked: () => ({ emit: { _tag: 'ReloadAsked' } }),
    UpdateAsked: () => ({ emit: { _tag: 'UpdateAsked' } }),
  },
});

export const SettingsView = View.make(Settings, (self) => <Body {...self} />);
