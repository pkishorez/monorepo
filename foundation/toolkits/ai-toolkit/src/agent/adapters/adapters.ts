import type { Client } from '../contract/index.ts';
import type { Adapter } from './adapter.ts';
import { antigravityAdapter } from './antigravity.ts';
import { claudeAdapter } from './claude.ts';
import { codexAdapter } from './codex.ts';
import { opencodeAdapter } from './opencode.ts';

export const adapterOf = (client: Client): Adapter => {
  switch (client.harness) {
    case 'claude':
      return claudeAdapter(client) as Adapter;
    case 'codex':
      return codexAdapter(client) as Adapter;
    case 'opencode':
      return opencodeAdapter(client) as Adapter;
    case 'antigravity':
      return antigravityAdapter(client) as Adapter;
  }
};
