import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { AboutCloud, AboutConnectServer } from '../../../replica/index.ts';

export const AppShape = Actor.define('App', {
  description: 'Connect: what it is, and the parts it talks to',
  requires: [AboutCloud, AboutConnectServer],
  input: Schema.Struct({ app: Schema.NullOr(Schema.String) }),
  model: { app: Schema.NullOr(Schema.String) },
  data: { cloud: AboutCloud.data, connectServer: AboutConnectServer.data },
  message: {},
});
