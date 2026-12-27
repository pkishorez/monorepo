import { View } from '@kestack/kabuki/react';
import {
  KnownComputers,
  KnownApps,
} from '../../../../../../../replica/index.ts';
import { computersWith } from '../../../../shared/index.ts';
import { AppShape } from './shape.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  on: {
    ComputerTurned: ({ computerId, on }) => ({
      emit: { _tag: 'Set', computerId, on },
    }),
    OpenAsked: () => ({ emit: { _tag: 'Opened' } }),
    RemoveAsked: (_, { data, props }) => ({
      emit: {
        _tag: 'Removed',
        computerIds: computersWith({ data }, props.app.id).map(
          ({ computerId }) => computerId,
        ),
      },
    }),
  },
});

export const AppView = View.make(App, (self) => <Body {...self} />);
