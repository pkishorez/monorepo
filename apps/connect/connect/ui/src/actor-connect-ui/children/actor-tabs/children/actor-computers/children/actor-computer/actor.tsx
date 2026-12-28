import { View } from '@kestack/kabuki/react';
import {
  DeleteData,
  KnownComputers,
  KnownApps,
} from '../../../../../../../replica/index.ts';
import { ComputerShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
    deletions: DeleteData.transactions.read(),
  },
  on: {
    OpenAsked: ({ app }) => ({ emit: { _tag: 'AppOpened', app } }),
    CheckAsked: (_, { props: { account } }) => ({
      command: KnownApps.refresh({ account: account.id }),
    }),
    UpdateAsked: ({ app }) => ({ emit: { _tag: 'UpdateAsked', app } }),
    AppAdded: ({ app }) => ({ emit: { _tag: 'AppAdded', app } }),
    AppRemoved: ({ app }) => ({ emit: { _tag: 'AppRemoved', app } }),
    DeleteDataAsked: ({ app }) => ({ emit: { _tag: 'DataUnwanted', app } }),
    StopAsked: () => ({ emit: { _tag: 'Changed', to: 'Stopped' } }),
    StartAsked: () => ({ emit: { _tag: 'Changed', to: 'Running' } }),
    RemoveAsked: () => ({ emit: { _tag: 'Changed', to: 'Removed' } }),
  },
});

export const ComputerView = View.make(Computer, (self) => <Body {...self} />);
