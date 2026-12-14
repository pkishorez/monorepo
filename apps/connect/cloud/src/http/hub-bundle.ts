import {
  type Bundle,
  BUNDLE_ENTRY,
  type BundleFile,
} from '@kestack/connect-cloud-contract/forward';
import {
  HUB_BUNDLE_PATH,
  HUB_PAGE,
} from '@kestack/connect-plugin-contract/shared';

const ROOT = HUB_BUNDLE_PATH.slice(0, HUB_BUNDLE_PATH.lastIndexOf('/') + 1);

const VERSION_LENGTH = 20;

const NO_STORE = { 'cache-control': 'no-store' };

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

const sha256 = async (bytes: Uint8Array<ArrayBuffer>) =>
  hex(await crypto.subtle.digest('SHA-256', bytes));

const answered = (status: number, why: string) =>
  Response.json({ error: 'NoHubBundle', why }, { status, headers: NO_STORE });

interface Made {
  readonly bundle: Bundle;
  readonly shell: Uint8Array<ArrayBuffer>;
}

export const hubBundleOver = (options: HubFiles) => {
  const built = new Map(options.files.map((file) => [file.path, file]));
  let making: Promise<Made> | undefined;

  const make = async (shell: Shell): Promise<Made> => {
    const answer = await shell();
    if (!answer.ok) throw new Error(`The App Shell answered ${answer.status}`);
    const page = new Uint8Array(await answer.arrayBuffer());
    const entry: BundleFile = {
      path: BUNDLE_ENTRY,
      sha256: await sha256(page),
      size: page.byteLength,
    };
    const files = [entry, ...options.files];
    const summary = files.map(({ path, sha256 }) => `${path} ${sha256}`);
    const version = (
      await sha256(new TextEncoder().encode(summary.join('\n')))
    ).slice(0, VERSION_LENGTH);
    return {
      bundle: { name: HUB_PAGE, version, entry: BUNDLE_ENTRY, files },
      shell: page,
    };
  };

  const made = (shell: Shell) => {
    making ??= make(shell).catch((cause: unknown) => {
      making = undefined;
      throw cause;
    });
    return making;
  };

  const shellOf = (request: Request, shell: Shell) =>
    made(shell).then(
      ({ shell }) =>
        new Response(request.method === 'HEAD' ? null : shell, {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-cache',
          },
        }),
      () => answered(503, 'The Hub’s App Shell did not answer.'),
    );

  const manifest = (shell: Shell) =>
    made(shell).then(
      ({ bundle }) => Response.json(bundle, { headers: NO_STORE }),
      () => answered(503, 'The Hub’s App Shell did not answer.'),
    );

  const fileOf = async (request: Request, path: string) =>
    (await options.file(path, request)) ??
    answered(404, `${path} is not served here.`);

  const claims = (pathname: string) => {
    if (pathname === HUB_BUNDLE_PATH) return true;
    if (!pathname.startsWith(ROOT)) return false;
    const path = pathname.slice(ROOT.length);
    return path === BUNDLE_ENTRY || built.has(path);
  };

  return (request: Request, shell: Shell): Promise<Response> | null => {
    const { pathname } = new URL(request.url);
    if (!claims(pathname)) return null;
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return Promise.resolve(
        new Response('Method not allowed', {
          status: 405,
          headers: { allow: 'GET, HEAD' },
        }),
      );
    if (options.files.length === 0)
      return Promise.resolve(
        answered(404, 'This Hub was not built, so it has no bundle.'),
      );
    if (pathname === HUB_BUNDLE_PATH) return manifest(shell);
    const path = pathname.slice(ROOT.length);
    return path === BUNDLE_ENTRY
      ? shellOf(request, shell)
      : fileOf(request, path);
  };
};

export interface HubFiles {
  readonly files: ReadonlyArray<BundleFile>;
  readonly file: (path: string, request: Request) => Promise<Response | null>;
}

type Shell = () => Promise<Response>;
