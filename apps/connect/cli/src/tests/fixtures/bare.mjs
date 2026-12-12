import { appendFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

const env = (name) => process.env[name] ?? '';
const listen = env('PLUGIN_LISTEN');
const at = listen.lastIndexOf(':');
const token = env('CONNECT_TOKEN');

appendFileSync(join(env('PLUGIN_DATA'), 'started.txt'), 'started\n');
console.log('bare is up');

const called = await fetch(`${env('CONNECT_URL')}/hello`, {
  headers: { 'connect-token': token },
}).then(
  (response) => response.status,
  (error) => String(error),
);
console.log(`the host answered ${called}`);

const server = createServer((request, response) => {
  if (request.headers['connect-token'] !== token) {
    response.writeHead(401);
    return response.end();
  }
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(
    JSON.stringify({
      path: request.url,
      data: readdirSync(env('PLUGIN_DATA')),
      uid: process.getuid?.() ?? null,
      computer: env('PLUGIN_COMPUTER'),
      credential: env('CONNECT_CREDENTIAL'),
    }),
  );
}).listen(Number(listen.slice(at + 1)), listen.slice(0, at));

process.once('SIGTERM', () => {
  console.log('bare is stopping');
  server.close(() => process.exit(0));
});
