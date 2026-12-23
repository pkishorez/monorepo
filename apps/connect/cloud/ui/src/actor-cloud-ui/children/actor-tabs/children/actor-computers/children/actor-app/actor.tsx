import { View } from '@kestack/kabuki/react';
import {
  KnownComputers,
  KnownReleases,
} from '../../../../../../../replica/index.ts';
import { AppShape } from './shape.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  on: {
    ComputerTurned: ({ computerId, on }) => ({
      emit: { _tag: 'Set', computerId, on },
    }),
    OpenAsked: () => ({ emit: { _tag: 'Opened' } }),
    UpdateAsked: () => ({ emit: { _tag: 'UpdateAsked' } }),
    RemoveAsked: () => ({ emit: { _tag: 'Removed' } }),
  },
});

export const AppView = View.make(App, (self) => <Body {...self} />);
