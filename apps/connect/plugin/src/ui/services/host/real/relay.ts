import { Cause, Effect, Exit, Fiber, Stream } from 'effect';
import type {
  FetchAsked,
  FetchPart,
  HostRefused,
} from '@kestack/connect-protocol/frame';
import { isDoorPath } from '@kestack/connect-protocol/frame';
import type { DoorFetch } from '../contract/index.js';

export type FetchOver = (
  asked: FetchAsked,
) => Stream.Stream<FetchPart, HostRefused | unknown>;

const NO_BODY = new Set([204, 205, 304]);

const whyOf = (cause: unknown) =>
  cause !== null && typeof cause === 'object' && 'why' in cause
    ? String(cause.why)
    : cause instanceof Error
      ? cause.message
      : String(cause);

const aborted = (signal: AbortSignal | null | undefined) =>
  signal?.reason instanceof Error
    ? signal.reason
    : new DOMException('The call was stopped.', 'AbortError');

const bodyOf = async (init: RequestInit | undefined) =>
  init?.body === undefined || init.body === null
    ? undefined
    : new Uint8Array(await new Response(init.body).arrayBuffer());

const headersOf = (init: RequestInit | undefined) =>
  Object.fromEntries(new Headers(init?.headers).entries());

export const relayFetch =
  (over: FetchOver): DoorFetch =>
  async (path, init) => {
    if (!isDoorPath(path))
      throw new TypeError(`${path} is not on this page’s door.`);
    const signal = init?.signal;
    if (signal?.aborted) throw aborted(signal);
    const body = await bodyOf(init);
    const asked: FetchAsked = {
      method: (init?.method ?? 'GET').toUpperCase(),
      path,
      headers: headersOf(init),
      ...(body === undefined ? {} : { body }),
    };
    return new Promise<Response>((resolve, reject) => {
      let bytes: ReadableStreamDefaultController<Uint8Array> | null = null;
      let headed = false;
      const fail = (cause: unknown) => {
        const error =
          cause instanceof Error ? cause : new TypeError(whyOf(cause));
        if (headed) bytes?.error(error);
        else reject(error);
      };
      const take = (part: FetchPart) =>
        Effect.sync(() => {
          if (part._tag === 'Bytes') {
            if (headed) bytes?.enqueue(part.bytes);
            return;
          }
          if (headed) return;
          headed = true;
          const stream = NO_BODY.has(part.status)
            ? null
            : new ReadableStream<Uint8Array>({
                start: (controller) => {
                  bytes = controller;
                },
                cancel: () => {
                  bytes = null;
                  stop();
                },
              });
          resolve(
            new Response(stream, {
              status: part.status,
              headers: part.headers,
            }),
          );
        });
      const fiber = Effect.runFork(Stream.runForEach(over(asked), take));
      const stop = () => {
        signal?.removeEventListener('abort', onAbort);
        Effect.runFork(Fiber.interrupt(fiber));
      };
      const onAbort = () => {
        fail(aborted(signal));
        stop();
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      fiber.addObserver((exit) => {
        signal?.removeEventListener('abort', onAbort);
        if (Exit.isSuccess(exit)) {
          if (headed) bytes?.close();
          else reject(new TypeError('The Hub gave no answer.'));
          return;
        }
        if (Exit.hasInterrupts(exit) && signal?.aborted) return;
        fail(
          Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)
            ? new TypeError(whyOf(Cause.squash(exit.cause)))
            : new TypeError('The Hub stopped relaying this call.'),
        );
      });
    });
  };
