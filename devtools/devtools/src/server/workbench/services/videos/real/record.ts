import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { Effect, Fiber, Stream } from 'effect';
import {
  KabukiSessions,
  flowsNamed,
  flowsText,
} from '@kestack/devtools-kabuki/devtools';
import type {
  FlowReport,
  ListedFlows,
} from '@kestack/devtools-kabuki/devtools';
import { urlInDevTools } from '../../../rpc/workbench/contract/index.js';
import { Playwright } from '../../playwright/contract/index.js';
import type { Video, VideoAsked } from '../contract/index.js';
import { failed } from './attempt.js';
import { FRAMES_A_SECOND, openCamera } from './camera.js';
import { ffmpegIsThere, startPicture, withSound } from './ffmpeg.js';
import { waveOf } from './sound.js';
import type { Heard } from './sound.js';

const LONGEST_DIAL = '30 seconds';
const LONGEST_VIDEO = '30 minutes';

const OPENING_LEFT_OUT = 1 * FRAMES_A_SECOND;
const HELD_AT_THE_END = 1.25 * FRAMES_A_SECOND;

const WENT_AWAY = failed('The app went away while it was recorded.');

const storyIn = (listed: ListedFlows, { flow, story }: VideoAsked) =>
  Effect.gen(function* () {
    if (story !== null) return story;
    const found =
      flow === null
        ? []
        : yield* Effect.orElseSucceed(flowsNamed(listed, flow), () => []);
    const [only, ...others] = found;
    return only !== undefined && others.length === 0
      ? only.story
      : yield* failed(
          `Give the id of one flow, or a story of step ids put together with kabuki_flows. ${flowsText(listed)}`,
        );
  });

const problemIn = ({ failure, steps }: FlowReport) =>
  failure === null
    ? null
    : `The flow failed at “${steps[failure.step]?.name}”: ${failure.reason}`;

export const recordVideo =
  ({ token }: { readonly token: string | null }) =>
  (asked: VideoAsked) =>
    Effect.gen(function* () {
      const playwright = yield* Playwright;
      const sessions = yield* KabukiSessions;
      yield* ffmpegIsThere;
      const program = yield* playwright.download('Chrome');
      const { address, file, size, hasSound } = asked;
      const session = `video-${randomUUID().slice(0, 8)}`;
      const camera = yield* openCamera({
        program,
        size,
        url: urlInDevTools({ address, session, token }),
      });
      yield* sessions
        .waitFor(session, LONGEST_DIAL)
        .pipe(Effect.mapError(() => failed(`${address} shows no Kabuki app.`)));
      const listed = yield* sessions.ask(session, (client) => client.flows());
      const story = yield* storyIn(listed, asked);

      const heard: Array<Heard> = [];
      let isBegun = false;
      let frames = -OPENING_LEFT_OUT;
      const takeFrame = yield* camera.holdStill;
      const playing = yield* sessions
        .ask(session, (client) =>
          Stream.runFold(
            client.playFlow({ story, speed: 1 }),
            (): FlowReport | null => null,
            (report, news) => {
              isBegun = true;
              if (news._tag === 'Heard')
                heard.push({ ...news, at: frames / FRAMES_A_SECOND });
              return news._tag === 'Ended' ? news.report : report;
            },
          ),
        )
        .pipe(Effect.forkScoped);

      yield* Effect.sync(() => mkdirSync(dirname(file), { recursive: true }));
      const picture = `${file}.picture.mp4`;
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => rmSync(picture, { force: true })),
      );
      const video = yield* startPicture(picture);
      let left = HELD_AT_THE_END;
      while (left > 0) {
        const frame = yield* takeFrame;
        if (playing.pollUnsafe() !== undefined) left--;
        if (!isBegun) continue;
        if (frames >= 0) yield* video.add(frame);
        frames++;
      }
      const report = yield* Fiber.join(playing);
      if (report === null) return yield* WENT_AWAY;
      yield* video.end;

      const seconds = frames / FRAMES_A_SECOND;
      if (hasSound)
        yield* withSound({
          picture,
          wave: waveOf(
            heard.filter(({ at }) => at >= 0),
            seconds,
          ),
          file,
        });
      else yield* Effect.sync(() => renameSync(picture, file));
      return { file, seconds, problem: problemIn(report) } satisfies Video;
    }).pipe(
      Effect.scoped,
      Effect.catchTags({
        PlaywrightFailed: ({ message }) => failed(message),
        FlowRefused: ({ reason }) => failed(reason),
        KabukiSessionNotFound: () => WENT_AWAY,
        RpcClientError: () => WENT_AWAY,
      }),
      Effect.timeoutOrElse({
        duration: LONGEST_VIDEO,
        orElse: () => failed(`It took longer than ${LONGEST_VIDEO}.`),
      }),
    );
