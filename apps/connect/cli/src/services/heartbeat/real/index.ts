import { Context, Effect, Layer } from 'effect';
import { SignIn } from '../../sign-in/contract/index.js';
import {
  CloudUnreachable,
  Heartbeat,
  type ReportAnswer,
} from '../contract/index.js';
import { HeartbeatClient } from './client.js';

const ANSWER = '10 seconds';

const tagOf = (error: unknown) =>
  (error as { readonly _tag?: string } | null)?._tag;

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(tagOf(error) ?? error);

export const answerOf = (error: unknown): ReportAnswer => {
  switch (tagOf(error)) {
    case 'Outdated':
      return {
        _tag: 'Outdated',
        line: (error as { readonly line: string }).line,
      };
    case 'ConnectionRemoved':
      return { _tag: 'Removed' };
    case 'Unauthenticated':
      return { _tag: 'SignedOut' };
    case 'ConnectionTaken':
      return {
        _tag: 'Unsent',
        problem:
          'Another User holds this Connection id. Run `ke-connect forget --name <name>` to start it again as a new Computer.',
      };
    default:
      return { _tag: 'Unsent', problem: messageOf(error) };
  }
};

const crashOf = (defect: unknown): ReportAnswer => ({
  _tag: 'Unsent',
  problem: `the Report crashed (${
    defect instanceof Error
      ? [defect.name, defect.message].filter(Boolean).join(': ')
      : String(defect)
  })`,
});

export const layer = (options: HeartbeatOptions) =>
  Layer.effect(
    Heartbeat,
    Effect.gen(function* () {
      const { signing } = yield* SignIn;
      const context = yield* Layer.build(
        HeartbeatClient.layer(
          options.cloud,
          options.version,
          options.contracts,
        ).pipe(Layer.provide(signing)),
      );
      const heartbeat = Context.get(context, HeartbeatClient);
      return Heartbeat.of({
        report: (report) =>
          heartbeat.Report(report).pipe(
            Effect.map((answer): ReportAnswer => ({
              _tag: 'Answered',
              plugins: answer.plugins,
            })),
            Effect.catch((error) => Effect.succeed(answerOf(error))),
            Effect.catchDefect((defect) => Effect.succeed(crashOf(defect))),
            Effect.timeoutOrElse({
              duration: ANSWER,
              orElse: () =>
                Effect.succeed<ReportAnswer>({
                  _tag: 'Unsent',
                  problem: `Cloud did not answer in ${ANSWER}`,
                }),
            }),
          ),
        remove: (id) =>
          heartbeat
            .Remove({ id })
            .pipe(
              Effect.mapError(
                (error) => new CloudUnreachable({ message: messageOf(error) }),
              ),
            ),
      });
    }),
  );

export interface HeartbeatOptions {
  readonly cloud: string;
  readonly version: string;
  readonly contracts: Readonly<Record<string, number>>;
}
