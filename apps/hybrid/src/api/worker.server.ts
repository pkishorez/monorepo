import { MAX_BYTES, rangeOf, sha256, stream } from './files/index.ts';
import { OUTBOX_TABLE, attempt, received, reset } from './outbox/index.ts';
import { REPORTS_TABLE, latest, readReport, save } from './reports/index.ts';
import { me } from './me/me.server.ts';

interface Env {
  readonly DB: D1Database;
  readonly AUTH_URL: string;
  readonly SITE_URL: string;
}

const APP_ORIGINS = [
  'capacitor://kestack-page.invalid',
  'https://kestack-page.invalid',
  'app://app.kishore.hybrid',
];

const CORS = {
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers':
    'Content-Type, Idempotency-Key, Range, Authorization, Expect-User, b3, traceparent',
  'access-control-expose-headers': 'Content-Length, Content-Range, ETag',
  'access-control-max-age': '600',
  vary: 'Origin',
} as const;

const corsFor = (request: Request, site: string) => {
  const origin = request.headers.get('origin');
  const known =
    origin !== null &&
    ((site !== '' && origin === new URL(site).origin) ||
      APP_ORIGINS.includes(origin));
  return known
    ? {
        ...CORS,
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
      }
    : { ...CORS, 'access-control-allow-origin': '*' };
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const refuse = (status: number, error: string) => json({ error }, status);

const count = (text: string | null, max: number) => {
  if (text === null || !/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value <= max ? value : null;
};

const keepingItsLength = (body: ReadableStream<Uint8Array>, length: number) => {
  const Fixed = (
    globalThis as {
      FixedLengthStream?: new (length: number) => TransformStream;
    }
  ).FixedLengthStream;
  if (Fixed === undefined) return body;
  const fixed = new Fixed(length);
  void body.pipeTo(fixed.writable).catch(() => {});
  return fixed.readable as ReadableStream<Uint8Array>;
};

const file = (request: Request, bytes: number, url: URL) => {
  const kbps = count(url.searchParams.get('kbps'), 10_000_000);
  const name =
    url.searchParams.get('name')?.replace(/[^\w.-]/g, '') || `${bytes}.bin`;
  const range = rangeOf(request.headers.get('range'), bytes);
  const headers: Record<string, string> = {
    'content-type': 'application/octet-stream',
    'content-disposition': `attachment; filename="${name}"`,
    'accept-ranges': 'bytes',
    etag: `"bytes-${bytes}"`,
    'cache-control': 'no-store',
  };
  if (range === 'unsatisfiable')
    return new Response(null, {
      status: 416,
      headers: { ...headers, 'content-range': `bytes */${bytes}` },
    });
  const [start, end] = range ?? [0, bytes];
  return new Response(
    request.method === 'HEAD'
      ? null
      : keepingItsLength(stream(start, end, kbps), end - start),
    {
      status: range === null ? 200 : 206,
      headers: {
        ...headers,
        'content-length': String(end - start),
        ...(range === null
          ? {}
          : { 'content-range': `bytes ${start}-${end - 1}/${bytes}` }),
      },
    },
  );
};

const ready = new WeakSet<D1Database>();

const tables = async (db: D1Database) => {
  if (!ready.has(db)) {
    await db.batch([db.prepare(OUTBOX_TABLE), db.prepare(REPORTS_TABLE)]);
    ready.add(db);
  }
  return db;
};

const sync = async (request: Request, url: URL, db: D1Database) => {
  if (request.method === 'GET')
    return json({ received: await received(await tables(db)) });
  if (request.method === 'DELETE') {
    await reset(await tables(db));
    return json({ reset: true });
  }
  if (request.method !== 'POST') return refuse(405, 'GET, POST or DELETE');
  const key = request.headers.get('idempotency-key');
  if (!key) return refuse(400, 'No Idempotency-Key');
  const fail = count(url.searchParams.get('fail'), 100) ?? 0;
  const status = url.searchParams.get('status') === '400' ? 400 : 503;
  const outcome = await attempt(
    await tables(db),
    key,
    await request.text(),
    fail,
    status,
  );
  return outcome.status === 200
    ? json({ key, attempts: outcome.attempts, deliveries: outcome.deliveries })
    : refuse(
        outcome.status,
        `Refused on purpose: try ${outcome.attempts} of the first ${fail}`,
      );
};

const reports = async (request: Request, db: D1Database) => {
  if (request.method === 'GET')
    return json({ reports: await latest(await tables(db)) });
  if (request.method !== 'POST') return refuse(405, 'GET or POST');
  const report = readReport(await request.json().catch(() => null));
  if (typeof report === 'string') return refuse(400, report);
  await save(await tables(db), report);
  return json({ saved: report.runId });
};

export const answer = async (
  request: Request,
  { DB: db, AUTH_URL }: Env,
): Promise<Response> => {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const [first, second, third] = parts;
  if (first === 'files' && second !== undefined && parts.length <= 3) {
    const bytes = count(second, MAX_BYTES);
    if (bytes === null)
      return refuse(400, `A size from 0 to ${MAX_BYTES} bytes`);
    if (third === 'sha256') return json({ bytes, sha256: sha256(bytes) });
    if (
      third === undefined &&
      (request.method === 'GET' || request.method === 'HEAD')
    )
      return file(request, bytes, url);
  }
  if (first === 'sync' && parts.length === 1) return sync(request, url, db);
  if (first === 'reports' && parts.length === 1) return reports(request, db);
  if (first === 'me' && parts.length === 1) return me(AUTH_URL)(request);
  return refuse(404, 'No such endpoint');
};

export const serve = async (request: Request, env: Env) => {
  const cors = corsFor(request, env.SITE_URL);
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  const answered = await answer(request, env).catch((error: unknown) =>
    refuse(500, error instanceof Error ? error.message : String(error)),
  );
  const response = new Response(answered.body, answered);
  for (const [name, value] of Object.entries(cors))
    response.headers.set(name, value);
  return response;
};

export default {
  fetch: (request: Request, env: Env) => serve(request, env),
};
