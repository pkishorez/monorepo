import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';

export const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});
