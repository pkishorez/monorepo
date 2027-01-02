import { Clock, Effect, Option, Schedule, Schema, Stream } from 'effect';
import { ReplySchema } from '@kestack/ai-toolkit/projection';
import { ShownCards } from '@kestack/connect-contracts/cards';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { reachOf } from '../../../../../../shared/index.ts';
import { CardPage, FileToSend } from '../../../../../../../replica/index.ts';
import { CardFrames } from '../../../../../../../services/card-frames/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { foundAgain } from '../../../../shared/index.ts';
import type { ChatShape } from './shape.ts';
import { filesToAsk, liveCards, liveKey } from './shared/index.ts';

interface Failed {
  readonly message: string;
}

const Here = {
  address: Schema.String,
  key: Schema.String,
  chatId: Schema.String,
};

export const stopChat = Command.make('stopChat', {
  args: Schema.Struct(Here),
  run: ({ chatId, ...at }) =>
    Effect.flatMap(ConnectServer, ({ chats }) => chats.stop(at, chatId)).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Stopped' }) as const,
        onFailure: ({ message }: Failed) =>
          ({ _tag: 'NotStopped', why: message }) as const,
      }),
    ),
});

export const answerChat = Command.make('answerChat', {
  args: Schema.Struct({
    ...Here,
    request: Schema.String,
    reply: ReplySchema,
  }),
  run: ({ chatId, request, reply, ...at }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.answer(at, chatId, request, reply),
    ).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Answered' }) as const,
        onFailure: ({ message }: Failed) =>
          ({ _tag: 'NotAnswered', request, why: message }) as const,
      }),
    ),
});

export const findFile = Command.make('findFile', {
  args: Schema.Struct({
    account: Schema.String,
    computer: Schema.String,
    before: FileToSend,
    file: Schema.File,
  }),
  run: ({ before, file, ...at }) =>
    foundAgain(at, before, file).pipe(
      Effect.match({
        onSuccess: () => ({ _tag: 'Changed' }) as const,
        onFailure: ({ message }: Failed) =>
          ({ _tag: 'NotChanged', why: message }) as const,
      }),
    ),
});

const TOGETHER = '40 millis';

const ASK_AGAIN = Schedule.min([
  Schedule.exponential('1 second'),
  Schedule.spaced('30 seconds'),
]);

export const askLinks = (self: SelfOf<typeof ChatShape>) =>
  Effect.gen(function* () {
    yield* Effect.sleep(TOGETHER);
    const now = yield* self.get;
    const asked = filesToAsk(now);
    if (asked === null) return;
    const { at, of } = asked;
    const { chats } = yield* ConnectServer;
    const links = yield* chats.links(at, now.props.chatId, of);
    yield* self.send({
      _tag: 'Linked',
      askedWith: at.key,
      of,
      links: links.map(
        (link) =>
          link && {
            ...link,
            address: new URL(link.address, at.address).href,
          },
      ),
    });
  }).pipe(Effect.retry(ASK_AGAIN), Effect.ignoreCause({ log: true }));

const A_MINUTE = 60_000;

export const endLinks = (self: SelfOf<typeof ChatShape>, until: number) =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    yield* Effect.sleep(Math.max(A_MINUTE, until - now));
    yield* self.send({ _tag: 'LinksEnded', until });
  });

const readShown = Schema.decodeUnknownOption(ShownCards);

export const showCard = (self: SelfOf<typeof ChatShape>, which: string) =>
  Effect.gen(function* () {
    const cardNow = Effect.map(self.get, (now) => {
      const card = liveCards(now).find((one) => liveKey(one) === which);
      const at =
        card === undefined
          ? null
          : reachOf({ ...now.props, computer: card.computer });
      return { now, card, at };
    });
    const { now, card } = yield* cardNow;
    if (card === undefined) return;
    const { line, computer, place, serverSha256 } = card;
    const { app: appId, tool, key } = line;
    const html = yield* CardPage.effect
      .stream({
        account: now.props.account.id,
        computer: computer.computerId,
        app: appId,
        tool,
        serverSha256,
      })
      .pipe(
        Stream.filter(({ _tag }) => _tag !== 'Pending'),
        Stream.runHead,
        Effect.map((read) =>
          Option.isSome(read) && read.value._tag !== 'Pending'
            ? (read.value.value?.html ?? null)
            : null,
        ),
      );
    if (html === null) return;
    const frames = yield* CardFrames;
    const { cards } = yield* ConnectServer;
    const call = (name: string, args: Readonly<Record<string, unknown>>) =>
      Effect.gen(function* () {
        const { at } = yield* cardNow;
        if (at === null)
          return yield* Effect.fail({ message: `${computer.name} is away` });
        const answer = yield* cards
          .call(at, { appId, tool: name }, args)
          .pipe(
            Effect.catchTag('ConnectServerUnreachable', () =>
              Effect.fail({ message: `Couldn’t reach ${computer.name}` }),
            ),
          );
        const shown = readShown(answer.structuredContent);
        if (name === tool && Option.isSome(shown))
          yield* self.send({
            _tag: 'CardRead',
            card: key,
            shown: shown.value,
          });
        return answer;
      });
    const into = document.getElementById(place);
    if (into === null) return;
    const seen = (yield* self.get).model.cards[key];
    yield* frames.show(
      {
        name: `From ${appId}`,
        html,
        tool,
        shown: seen?.shown ?? line.shown,
        height: seen?.height ?? null,
      },
      into,
      {
        call,
        sized: (height) => self.send({ _tag: 'CardSized', card: key, height }),
      },
    );
    return yield* Effect.never;
  });
