import { createServer } from 'node:http';

const listen = process.env.PLUGIN_LISTEN ?? '';
const at = listen.lastIndexOf(':');
createServer((request, response) => {
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ path: request.url, headers: request.headers }));
}).listen(Number(listen.slice(at + 1)), listen.slice(0, at));
