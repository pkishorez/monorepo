import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { HapticsOn, ReduceMotion } from '../../../../../../../replica/index.ts';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { AccountAsked, Who } from '../../../../../../shared/index.ts';
import { AppRelease, Went } from '../../../../shared/index.ts';

export const SettingsShape = Actor.define('Settings', {
  description:
    'What belongs to this device and to the User, not to one Computer: how Connect looks, moves and feels here, the accounts signed in, and whether Connect is up to date',
  requires: [CloudUi, ...Replica.requires(HapticsOn, ReduceMotion)],
  props: {
    account: Who.fields.account,
    accounts: Who.fields.accounts,
    switchingTo: Who.fields.switchingTo,
    accountProblem: Who.fields.problem,
    release: AppRelease.annotate({ examples: [{ update: null }] }),
    isOpen: Schema.Boolean,
  },
  message: {
    Went,
    HapticsSwitched: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Switch haptics',
      description:
        'Turns the taps felt on this device on or off, in Connect and its Apps.',
    }),
    ReduceMotionSwitched: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Switch reduced motion',
      description:
        'Makes things fade instead of moving on this device, in Connect and its Apps, or move again.',
    }),
    AccountAsked,
    ReloadAsked: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description: 'Asks Cloud whether a newer Connect waits.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update Connect',
      description: 'Moves Connect to its newest, on every Computer.',
    }),
  },
  emits: { Went, ReloadAsked: {}, UpdateAsked: {} },
  data: { haptics: HapticsOn.data, reduceMotion: ReduceMotion.data },
});
