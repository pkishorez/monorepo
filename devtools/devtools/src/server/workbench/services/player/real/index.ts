import { execFile, spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { dirname } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { Effect, Layer, Queue, Schema, Stream, Struct } from 'effect';
import { ScenarioCall } from '@kestack/workbench/scenario';
import {
  Scenario,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';
import { Player } from '../contract/index.js';
import type { PlayAsked, Played } from '../contract/index.js';
import { LIST, PROGRAM } from './program.js';

const DEVTOOLS_OWN = /^(NODE_ENV|NODE_OPTIONS|TSX_TSCONFIG_PATH|npm_.*)$/;

const Said = Schema.Union([
  Schema.TaggedStruct('Asked', { id: Schema.Number, call: ScenarioCall }),
  Schema.TaggedStruct('Ended', {
    problem: Schema.NullOr(Schema.String),
    given: Schema.NullOr(Schema.String),
  }),
]);

const isSaid = Schema.is(Said);

const decodeListed = Schema.decodeUnknownEffect(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        ...Struct.omit(Scenario.fields, ['group']),
        setups: Schema.Array(
          Schema.Struct({ id: Schema.String, name: Schema.String }),
        ),
        isAlone: Schema.Boolean,
      }),
    ),
  ),
);

const envForPrograms = (certificate: string | null) => ({
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !DEVTOOLS_OWN.test(name)),
  ),
  ...(certificate === null ? {} : { NODE_EXTRA_CA_CERTS: certificate }),
});

export const playerLayer = ({
  conditions,
}: {
  readonly conditions: ReadonlyArray<string>;
}) => {
  const running = (program: string) => [
    ...conditions.map((condition) => `--conditions=${condition}`),
    '--input-type=module',
    '-e',
    program,
  ];

  const begin = ({
    file,
    part,
    given,
    pictures,
    log,
    certificate,
  }: PlayAsked<never>) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const output = openSync(log, 'a');
        const program = spawn(process.execPath, running(PROGRAM), {
          cwd: dirname(file),
          env: envForPrograms(certificate),
          stdio: ['ignore', output, output, 'ipc'],
        });
        closeSync(output);
        program.send(
          {
            playwright: import.meta.resolve('playwright-core'),
            file,
            part,
            given,
            pictures,
          },
          () => undefined,
        );
        return program;
      }),
      (program) => Effect.sync(() => program.kill('SIGKILL')),
    );

  return Layer.succeed(Player)({
    list: (file) =>
      Effect.callback<string, WorkbenchUnreadable>((resume, signal) => {
        execFile(
          process.execPath,
          [...running(LIST), file],
          {
            cwd: dirname(file),
            env: envForPrograms(null),
            signal,
            timeout: 30_000,
          },
          (error, out, err) =>
            resume(
              error === null
                ? Effect.succeed(out)
                : Effect.fail(
                    new WorkbenchUnreadable({
                      file,
                      message: err.trim() || error.message,
                    }),
                  ),
            ),
        );
      }).pipe(
        Effect.flatMap((out) =>
          Effect.mapError(
            decodeListed(out),
            ({ message }) => new WorkbenchUnreadable({ file, message }),
          ),
        ),
      ),
    play: <R>(asked: PlayAsked<R>) =>
      Effect.gen(function* () {
        const program = yield* begin(asked as PlayAsked<never>);
        const said = Stream.callback<unknown>((queue) =>
          Effect.sync(() => {
            program.on('message', (one) => Queue.offerUnsafe(queue, one));
            const failed = (problem: string) =>
              Queue.offerUnsafe(queue, { _tag: 'Ended', problem, given: null });
            program.once('error', ({ message }) => failed(message));
            program.once('exit', () => failed('It ended its own process.'));
          }),
        );
        let played: Played = { problem: null, given: null };
        yield* said.pipe(
          Stream.filter(isSaid),
          Stream.takeUntil((one) => one._tag === 'Ended'),
          Stream.mapEffect(
            (one) =>
              one._tag === 'Ended'
                ? Effect.sync(() => {
                    played = {
                      problem:
                        one.problem === null
                          ? null
                          : stripVTControlCharacters(one.problem).trim(),
                      given: one.given,
                    };
                  })
                : Effect.match(asked.answer(one.call), {
                    onSuccess: (answer) =>
                      void program.send({ id: one.id, answer }),
                    onFailure: ({ message }) =>
                      void program.send({ id: one.id, problem: message }),
                  }),
            { concurrency: 'unbounded' },
          ),
          Stream.runDrain,
        );
        return played;
      }).pipe(Effect.scoped),
  });
};
