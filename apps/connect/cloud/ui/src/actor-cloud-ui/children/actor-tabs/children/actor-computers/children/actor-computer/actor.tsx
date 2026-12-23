import { View } from '@kestack/kabuki/react';
import {
  DeleteData,
  KnownComputers,
  KnownReleases,
} from '../../../../../../../replica/index.ts';
import { ComputerShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
      account: props.account.id,
    })),
    deletions: DeleteData.transactions.read(),
  },
  on: {
    AppTurned: ({ app, on }) => ({ emit: { _tag: 'AppSet', app, on } }),
    DeleteDataAsked: ({ app }) => ({ emit: { _tag: 'DataUnwanted', app } }),
    StopAsked: () => ({ emit: { _tag: 'Changed', to: 'Stopped' } }),
    StartAsked: () => ({ emit: { _tag: 'Changed', to: 'Running' } }),
    RemoveAsked: () => ({ emit: { _tag: 'Changed', to: 'Removed' } }),
  },
});

export const ComputerView = View.make(Computer, (self) => <Body {...self} />);
