import { MAX_BYTES, rangeOf, sha256, stream } from './files/index.ts';
import { OUTBOX_TABLE, attempt, received, reset } from './outbox/index.ts';
import { REPORTS_TABLE, latest, readReport, save } from './reports/index.ts';
import { whoami } from './whoami/index.ts';

/*
 * The API Worker the demo pages and the self-test call, from the site, a
 * service worker or a native app alike, so any origin may call it:
 *
 *   GET    /files/:bytes?kbps=&name=   made-up bytes, with Range, optionally slow
 *   GET    /files/:bytes/sha256        their SHA-256, as hex
 *   POST   /sync?fail=N&status=503|400 one try of an outbox job, by Idempotency-Key
 *   GET    /sync                       every key received, with its counts
 *   DELETE /sync                       forgets them
 *   POST   /reports, GET /reports      the self-test's runs
 *   GET    /whoami                     a page naming who the Auth Worker's cookie is for
 *
 * Its two tables are made on the first request that needs them.
 */

interface Env {
  readonly DB: D1Database;
  /** The Auth Worker, which `/whoami` asks who a cookie belongs to. */
  readonly AUTH_URL: string;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'Content-Type, Idempotency-Key, Range',
  'access-control-expose-headers': 'Content-Length, Content-Range, ETag',
  'access-control-max-age': '600',
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const refuse = (status: number, error: string) => json({ error }, status);

/** A count from the URL, or `null` when it is not a whole number in range. */
const count = (text: string | null, max: number) => {
  if (text === null || !/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value <= max ? value : null;
};

/**
 * A Worker drops a `content-length` set by hand on a streamed body and sends
 * it chunked. Through a FixedLengthStream the length goes out, which
 * Android's DownloadManager needs to resume and every client needs to show
 * progress against a total.
 */
const sized = (body: ReadableStream<Uint8Array>, length: number) => {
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
      : sized(stream(start, end, kbps), end - start),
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

/** The database, its tables made once per Worker. */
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

/** Answers one request, with `env.DB` for what it keeps. */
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
  if (first === 'whoami' && parts.length === 1 && request.method === 'GET')
    return whoami(request, AUTH_URL);
  return refuse(404, 'No such endpoint');
};

/** Answers a request, the preflight included, with CORS open to any origin. */
export const serve = async (request: Request, env: Env) => {
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: CORS });
  const response = await answer(request, env).catch((error: unknown) =>
    refuse(500, error instanceof Error ? error.message : String(error)),
  );
  for (const [name, value] of Object.entries(CORS))
    response.headers.set(name, value);
  return response;
};

export default {
  fetch: (request: Request, env: Env) => serve(request, env),
};
