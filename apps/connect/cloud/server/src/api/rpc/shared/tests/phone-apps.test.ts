import { expect, it } from 'vitest';
import { phoneAppsHandler } from '../phone-apps.ts';

const PHONE = 'capacitor://kestack-page.invalid';

const asked = (method: string, origin?: string) =>
  phoneAppsHandler(() =>
    Promise.resolve(new Response('answered', { status: 201 })),
  )(
    new Request('https://cloud.test/rpc', {
      method,
      headers: {
        ...(origin === undefined ? {} : { origin }),
        'access-control-request-headers': 'authorization,content-type',
      },
    }),
  );

it('lets the iOS and Android apps ask first, then call', async () => {
  const first = await asked('OPTIONS', PHONE);
  expect(first.status).toBe(204);
  expect(first.headers.get('access-control-allow-origin')).toBe(PHONE);
  expect(first.headers.get('access-control-allow-headers')).toBe(
    'authorization,content-type',
  );
  const then = await asked('POST', PHONE);
  expect([then.status, await then.text()]).toEqual([201, 'answered']);
  expect(then.headers.get('access-control-allow-origin')).toBe(PHONE);
});

it('lets no other site read an answer', async () => {
  for (const origin of ['https://evil.test', undefined])
    expect(
      (await asked('POST', origin)).headers.get('access-control-allow-origin'),
    ).toBeNull();
});
