import { Effect } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import {
  AGENTS_PATH,
  CHATS_PATH,
  HUB_AGENTS_PATH,
  HUB_CHATS_PATH,
  TARGET_HEADER,
} from '@kestack/connect-protocol/agent';
import { isHubOnPhone } from '@kestack/connect-protocol/frame';
import { mayCall, signChatCredential } from '@kestack/connect-protocol/forward';
import { EVERY_PLUGIN } from '@kestack/connect-protocol/live';
import { nameOf, problem, signedOut } from './answers.js';
import { type DoorComputer, reachable, send } from './forward.js';

const COMPUTER = /^[A-Za-z0-9_-]{1,128}$/;

const BODY_MAX = 1024 * 1024;

const MINTED = new Set(['Start', 'Send', 'Respond']);

const PASSED = ['accept', 'content-type'];

const TOO_OLD = new Set([401, 404]);

type Line = 'agents' | 'chats';

export const isHubAgentsPath = (pathname: string) =>
  pathname.startsWith(HUB_AGENTS_PATH) || pathname.startsWith(HUB_CHATS_PATH);

export const tooOldForAgents = (computer: DoorComputer) =>
  problem(
    409,
    'ComputerTooOld',
    `Update ke-connect on ${nameOf(computer)} to use agents.`,
  );

interface Minting {
  readonly user: string;
  readonly computer: DoorComputer;
  readonly computers: ReadonlyArray<DoorComputer>;
  readonly at: number;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const headerOf = (line: Json, name: string): string | null => {
  const headers = line['headers'];
  if (!Array.isArray(headers)) return null;
  const found = headers.find(
    (pair): pair is [string, string] =>
      Array.isArray(pair) &&
      typeof pair[0] === 'string' &&
      pair[0].toLowerCase() === name &&
      typeof pair[1] === 'string',
  );
  return found?.[1] ?? null;
};

const targetOf = (line: Json, payload: Json): string | null => {
  const named = payload['target'];
  const fromPayload = typeof named === 'string' ? named : null;
  return line['tag'] === 'Start'
    ? fromPayload
    : (headerOf(line, TARGET_HEADER) ?? fromPayload);
};

class Refusal {
  constructor(readonly answer: Response) {}
}

const minted = async (text: string, minting: Minting): Promise<string> => {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  const written = await Promise.all(
    lines.map(async (raw) => {
      let line: unknown;
      try {
        line = JSON.parse(raw);
      } catch {
        throw new Refusal(problem(400, 'NotRpc', 'It is not an RPC call.'));
      }
      if (
        !isObject(line) ||
        line['_tag'] !== 'Request' ||
        typeof line['tag'] !== 'string' ||
        !MINTED.has(line['tag']) ||
        !isObject(line['payload'])
      )
        return raw;
      const { credential: _sent, ...payload } = line['payload'];
      const target = targetOf(line, payload);
      const plugin = payload['plugin'];
      if (
        target === null ||
        typeof plugin !== 'string' ||
        !minting.computers.some(({ id }) => id === target)
      )
        throw new Refusal(
          problem(
            403,
            'TargetNotYours',
            'A Chat may be about only one of your Computers.',
          ),
        );
      const credential = await signChatCredential(minting.computer.key, {
        user: minting.user,
        computer: minting.computer.id,
        plugin,
        target,
        at: minting.at,
      });
      return JSON.stringify({ ...line, payload: { ...payload, credential } });
    }),
  );
  return `${written.join('\n')}\n`;
};

const bodyOf = async (request: Request): Promise<string | Refusal> => {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > BODY_MAX)
    return new Refusal(problem(413, 'TooLarge', 'The call is too large.'));
  const text = await request.text();
  return new TextEncoder().encode(text).length > BODY_MAX
    ? new Refusal(problem(413, 'TooLarge', 'The call is too large.'))
    : text;
};

export const hubAgentsOver =
  (options: {
    readonly computers: (
      userId: string,
    ) => Effect.Effect<ReadonlyArray<DoorComputer>>;
    readonly whoIs: (request: Request) => Promise<Principal | null>;
    readonly fetch: typeof globalThis.fetch;
    readonly now: () => number;
  }) =>
  async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    if (
      request.method !== 'POST' ||
      origin === null ||
      (origin !== url.origin && !isHubOnPhone(origin))
    )
      return problem(
        403,
        'NotTheHub',
        'Only the Hub may reach a Computer’s agents.',
      );
    const line: Line = url.pathname.startsWith(HUB_CHATS_PATH)
      ? 'chats'
      : 'agents';
    const prefix = line === 'chats' ? HUB_CHATS_PATH : HUB_AGENTS_PATH;
    const id = url.pathname.replace(/\/+$/, '').slice(prefix.length);
    if (
      !COMPUTER.test(id) ||
      !mayCall({ _tag: 'You' }, { plugin: EVERY_PLUGIN, door: line })
    )
      return problem(404, 'ComputerNotFound', `You have no Computer ${id}.`);
    const principal = await options.whoIs(request).catch(() => undefined);
    if (principal === undefined)
      return problem(
        503,
        'SignInUnavailable',
        'The sign-in service did not answer.',
      );
    if (principal === null) return signedOut();
    const computers = await Effect.runPromise(
      options.computers(principal.user.id),
    );
    const computer = computers.find((each) => each.id === id);
    if (computer === undefined)
      return problem(404, 'ComputerNotFound', `You have no Computer ${id}.`);
    const at = options.now();
    if (computer.url === null || !reachable(computer, at))
      return problem(503, 'ComputerOffline', `${nameOf(computer)} is offline.`);
    const read = await bodyOf(request);
    if (read instanceof Refusal) return read.answer;
    let body = read;
    if (line === 'chats') {
      try {
        body = await minted(read, {
          user: principal.user.id,
          computer,
          computers,
          at,
        });
      } catch (error) {
        if (error instanceof Refusal) return error.answer;
        throw error;
      }
    }
    const headers = new Headers();
    for (const name of PASSED) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    return Effect.runPromise(
      send({
        fetch: options.fetch,
        computer: { ...computer, url: computer.url },
        plugin: EVERY_PLUGIN,
        at,
        sent: {
          method: 'POST',
          rest: line === 'chats' ? CHATS_PATH : AGENTS_PATH,
          headers,
          body,
        },
      }).pipe(
        Effect.map((answer) =>
          TOO_OLD.has(answer.status) ? tooOldForAgents(computer) : answer,
        ),
        Effect.catch(() =>
          Effect.succeed(
            problem(502, 'ComputerUnreachable', 'It did not answer.'),
          ),
        ),
      ),
    );
  };
