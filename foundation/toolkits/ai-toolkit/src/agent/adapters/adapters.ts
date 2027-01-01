import type { Client } from '../contract/index.ts';
import type { Adapter } from './adapter.ts';
import { claudeAdapter } from './claude.ts';
import { opencodeAdapter } from './opencode.ts';

export const adapterOf = (client: Client): Adapter => {
  switch (client.harness) {
    case 'claude':
      return claudeAdapter(client) as Adapter;
    case 'opencode':
      return opencodeAdapter(client) as Adapter;
  }
};
