import { StdTable } from '@kestack/std-toolkit/db';
import { ConnectionRecord } from './connection.js';
import { OwnPluginRecord } from './own-plugin.js';
import { PluginRecord } from './plugin.js';
import { TokenRecord } from './token.js';

const table = StdTable.define('connections')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const connections = table
  .entity(ConnectionRecord)
  .primary({ pk: ['id'] })
  .index('GSI1', 'byOwner', { pk: ['userId'], sk: ['id'] })
  .build();

const ownPlugins = table
  .entity(OwnPluginRecord)
  .primary({ pk: ['userId'] })
  .build();

const plugins = table
  .entity(PluginRecord)
  .primary({ pk: ['userId'] })
  .build();

const tokens = table
  .entity(TokenRecord)
  .primary({ pk: ['id'] })
  .index('GSI1', 'byOwner', { pk: ['userId'], sk: ['id'] })
  .build();

export const cloudTable = StdTable.make(table, {
  connections,
  ownPlugins,
  plugins,
  tokens,
});
