import { group } from './group.js';
import { layer } from './client.js';
import { handlers } from './server.js';

/** Merge the group into an API, serve one storage per connection and use the same client for the Layer. */
export const ReplicaRpc = { group, layer, handlers } as const;
