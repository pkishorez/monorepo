import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { onTestFinished } from 'vitest';

export const sha256 = (content: string | Uint8Array) =>
  createHash('sha256').update(content).digest('hex');

export const site = async (files: {
  readonly [path: string]: string | Uint8Array;
}) => {
  const asked: Array<string> = [];
  const server = createServer((request, response) => {
    const path = request.url ?? '';
    asked.push(path);
    const content = files[path];
    if (path === '/cut-short') {
      response.writeHead(200, { 'content-length': 100 });
      response.write('half');
      setTimeout(() => response.destroy(), 20);
    } else if (content === undefined) response.writeHead(404).end();
    else response.end(content);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  onTestFinished(() => void server.close());
  const { port } = server.address() as AddressInfo;
  return { asked, url: (path: string) => `http://127.0.0.1:${port}${path}` };
};
