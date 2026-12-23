import { View } from '@kestack/kabuki/react';
import { ComputerApps, Hello } from '../../../../../replica/index.ts';
import { deleteData } from './effects.ts';
import { ComputerShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({
  init: ({ name }) => ({ model: { name, deleting: [], why: null } }),
  data: {
    hello: Hello.read(({ props }) => ({
      address: props.address,
      key: props.key,
    })),
    apps: ComputerApps.read(({ props }) => ({
      address: props.address,
      key: props.key,
    })),
  },
  on: {
    DeleteDataAsked: ({ id }, { model }) =>
      model.deleting.includes(id)
        ? {}
        : { model: { deleting: [...model.deleting, id], why: null } },
    DataDeleted: ({ id }, { model }) => ({
      model: { deleting: model.deleting.filter((one) => one !== id) },
    }),
    DataNotDeleted: ({ id, why }, { model }) => ({
      model: { deleting: model.deleting.filter((one) => one !== id), why },
    }),
  },
  workers: {
    deleteData: { each: ({ model }) => model.deleting, run: deleteData },
  },
});

export const ComputerView = View.make(Computer, (self) => <Body {...self} />);
