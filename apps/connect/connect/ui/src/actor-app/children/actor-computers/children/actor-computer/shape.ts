import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ComputerApps, Hello } from '../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';

const AppId = Schema.String.annotate({ examples: ['todos', 'notes'] });

const Why = Schema.String.annotate({
  examples: ['Todos is running on Ada-MacBook'],
});

export const ComputerShape = Actor.define('Computer', {
  description:
    "One Computer that is online: says hello to its Connect server, shows each App's state there, and deletes the data an App left behind",
  requires: [Hello, ComputerApps, ConnectServer],
  input: { name: Schema.String },
  props: {
    address: Schema.String,
    key: Schema.String,
    names: Schema.Record(Schema.String, Schema.String),
  },
  model: {
    name: Schema.String,
    deleting: Schema.Array(Schema.String),
    why: Schema.NullOr(Why),
  },
  message: {
    DeleteDataAsked: Schema.Struct({ id: AppId }).annotate({
      title: 'Delete data',
      description:
        'Deletes for good the data an App left behind on this Computer, once it no longer runs here.',
    }),
    DataDeleted: { id: AppId },
    DataNotDeleted: { id: AppId, why: Why },
  },
  data: { hello: Hello.data, apps: ComputerApps.data },
});
