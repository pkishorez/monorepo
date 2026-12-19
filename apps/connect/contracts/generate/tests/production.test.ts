import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, it } from 'vitest';
import { readContracts } from '../checkout.ts';
import { downloadContracts } from '../production.ts';
import { released } from '../release.ts';

const server = createServer();
afterEach(() => void server.close());

const serve = async (status: number, body: string) => {
  server.removeAllListeners('request');
  server.on('request', ({ url }, response) =>
    response.writeHead(url === '/contracts.json' ? status : 404).end(body),
  );
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

it('is read as it was published', async () => {
  const contracts = released(await readContracts(), '2027-01-03T10:42:07.000Z');
  const url = await serve(200, JSON.stringify(contracts));
  const live = await downloadContracts(url);
  expect(live).toEqual(contracts);
  expect(Object.keys(live!['cloud/for-launcher']!.versions[0]!)).toEqual([
    'version',
    'date',
    'why',
    'changes',
    'breaks',
  ]);
});

it('is unknown when production does not answer', async () => {
  expect(await downloadContracts(await serve(522, 'error'))).toBeNull();
});

it('fails when production answers something else', async () => {
  const url = await serve(200, '{"cloud/for-launcher":1}');
  await expect(downloadContracts(url)).rejects.toThrow();
});
