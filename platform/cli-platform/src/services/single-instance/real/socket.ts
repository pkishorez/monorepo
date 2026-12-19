import { createConnection, createServer } from 'node:net';
import type { Server } from 'node:net';
import { Duration, Effect } from 'effect';

const WAIT = Duration.seconds(1);
const SILENT = '';

export const answerAt = (path: string) =>
  Effect.callback<string | null>((resume) => {
    const socket = createConnection(path);
    let connected = false;
    let said = SILENT;
    const end = () => {
      socket.destroy();
      resume(Effect.succeed(connected ? said : null));
    };
    socket.setTimeout(Duration.toMillis(WAIT), end);
    socket.on('connect', () => {
      connected = true;
    });
    socket.on('data', (data) => {
      said += data.toString();
    });
    socket.on('end', end);
    socket.on('error', end);
    return Effect.sync(() => socket.destroy());
  });

export const listenAt = (path: string, saying: string) =>
  Effect.callback<Server, Error>((resume) => {
    const server = createServer((socket) => {
      socket.on('error', () => socket.destroy());
      socket.end(saying);
    });
    server.once('error', (error) => resume(Effect.fail(error)));
    server.listen(path, () => resume(Effect.succeed(server)));
  });

export const stop = (server: Server) =>
  Effect.callback<void>((resume) => {
    server.close(() => resume(Effect.void));
  });
