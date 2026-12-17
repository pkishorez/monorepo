import { Context, Effect, Layer, Stream } from 'effect';
import { expect, it } from 'vitest';
import { zeroInsets } from '@kestack/connect-host-contract';
import { Host } from '@kestack/connect-plugin/ui';
import { hostOver } from '@kestack/connect-plugin-ui/testing';
import {
  type Cloud,
  makeBoard,
  type Phone,
  serveHost,
} from '@kestack/connect-hub/testing';
import { noAgentsHere, noPhoneHere } from '../../frame.ts';

const AT = { plugin: 'library', account: 'ada' };

it('a page’s link and file reach the Hub’s phone for that app only, and nothing the contract refuses does', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const asked: Array<string> = [];
        const phone: Phone['Service'] = {
          ...noPhoneHere,
          openLink: (at, url) =>
            Effect.sync(() => void asked.push(`${at.plugin} opens ${url}`)),
          saveFile: (at, { name, type, bytes }) =>
            Effect.sync(
              () =>
                void asked.push(
                  `${at.plugin} saves ${name} ${type} ${bytes.byteLength}`,
                ),
            ),
        };
        const { port1, port2 } = yield* Effect.acquireRelease(
          Effect.sync(() => new MessageChannel()),
          (ports) =>
            Effect.sync(() => {
              ports.port1.close();
              ports.port2.close();
            }),
        );
        yield* Layer.build(
          serveHost(port2, {
            at: AT,
            local: false,
            cloud: {
              listing: () => Stream.never,
            } as unknown as Cloud['Service'],
            phone,
            agents: noAgentsHere,
            board: yield* makeBoard,
            around: {
              space: Stream.make({
                insets: zeroInsets,
                screen: zeroInsets,
                keyboard: 0,
              }),
              theme: Stream.make({ theme: 'light' as const }),
            },
            signedIn: Stream.never,
          }) as Layer.Layer<never>,
        );
        const host = Context.get(yield* Layer.build(hostOver(port1)), Host);

        yield* host.openLink('https://example.com/watch?v=1');
        yield* host.saveFile({
          name: 'Lesson one.txt',
          type: 'text/plain;charset=utf-8',
          bytes: new TextEncoder().encode('hello'),
        });
        const refused = yield* Effect.flip(host.openLink('javascript:void 0'));

        expect(refused._tag).toBe('HostRefused');
        expect(asked).toEqual([
          'library opens https://example.com/watch?v=1',
          'library saves Lesson one.txt text/plain;charset=utf-8 5',
        ]);
      }),
    ),
  ));
