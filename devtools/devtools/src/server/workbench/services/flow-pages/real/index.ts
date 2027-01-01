import { randomUUID } from 'node:crypto';
import { Effect, Layer, Option, Stream } from 'effect';
import { KabukiSessions } from '@kestack/devtools-kabuki/devtools';
import type { FlowReport } from '@kestack/devtools-kabuki/devtools';
import { urlInDevTools } from '../../../rpc/workbench/contract/index.js';
import { Playwright } from '../../playwright/contract/index.js';
import { FlowPageFailed, FlowPages } from '../contract/index.js';
import type { FlowSize, Story } from '../contract/index.js';

const KINDS = { phone: 'Safari', desktop: 'Chrome' } as const;

const LONGEST_DIAL = '30 seconds';
const MOST_PAGES = 2;

const failed = (message: string) => new FlowPageFailed({ message });

const WENT_AWAY = 'The app went away while its flows played.';

const inTurns = <A>(all: ReadonlyArray<A>, turns: number) =>
  Array.from({ length: Math.min(turns, all.length) }, (_, turn) =>
    all.flatMap((one, at) => (at % turns === turn ? [{ one, at }] : [])),
  );

export const flowPagesLayer = ({ token }: { readonly token: string | null }) =>
  Layer.effect(FlowPages)(
    Effect.gen(function* () {
      const playwright = yield* Playwright;
      const sessions = yield* KabukiSessions;

      const openOn = (address: string, size: FlowSize) =>
        Effect.gen(function* () {
          const kind = KINDS[size];
          const session = `flows-${randomUUID().slice(0, 8)}`;
          yield* playwright.open({
            kind,
            program: yield* playwright.download(kind),
            profile: null,
            url: urlInDevTools({ address, session, token }),
          });
          yield* Effect.mapError(sessions.waitFor(session, LONGEST_DIAL), () =>
            failed(`${address} shows no Kabuki app.`),
          );
          return session;
        }).pipe(
          Effect.catchTag('PlaywrightFailed', ({ message }) => failed(message)),
        );

      const playIn = (session: string, story: Story) =>
        sessions
          .ask(session, (client) =>
            Stream.runLast(client.playFlow({ story, speed: 'instant' })),
          )
          .pipe(
            Effect.catchTags({
              FlowRefused: ({ reason }) => failed(reason),
              KabukiSessionNotFound: () => failed(WENT_AWAY),
              RpcClientError: () => failed(WENT_AWAY),
            }),
            Effect.flatMap((last) =>
              Option.isSome(last) && last.value._tag === 'Ended'
                ? Effect.succeed(last.value.report)
                : failed(WENT_AWAY),
            ),
          );

      return FlowPages.of({
        listed: (address) =>
          Effect.scoped(
            Effect.flatMap(openOn(address, 'desktop'), (session) =>
              Effect.mapError(
                sessions.ask(session, (client) => client.flows()),
                () => failed(WENT_AWAY),
              ),
            ),
          ),
        play: ({ address, size, stories }) =>
          Effect.map(
            Effect.forEach(
              inTurns(stories, MOST_PAGES),
              (own) =>
                Effect.scoped(
                  Effect.flatMap(openOn(address, size), (session) =>
                    Effect.forEach(own, ({ one, at }) =>
                      Effect.map(
                        playIn(session, one),
                        (report) => [at, report] as const,
                      ),
                    ),
                  ),
                ),
              { concurrency: 'unbounded' },
            ),
            (played): ReadonlyArray<FlowReport> =>
              played
                .flat()
                .toSorted(([a], [b]) => a - b)
                .map(([, report]) => report),
          ),
      });
    }),
  );
