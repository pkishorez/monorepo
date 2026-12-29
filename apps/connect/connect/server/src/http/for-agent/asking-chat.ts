import { Effect } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { toolsPath } from '../../actor-server/index.ts';

const CHAT = new RegExp(`^${toolsPath('([^/?]+)')}`);

export const askingChat = Effect.map(
  HttpServerRequest.HttpServerRequest,
  ({ url }) => CHAT.exec(url)?.[1] ?? '',
);
