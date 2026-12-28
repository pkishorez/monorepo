import { Effect, Stream, type Scope } from 'effect';
import type { JobStatus } from '../../projection/index.ts';
import type { AgentError } from '../contract/index.ts';
import { OwnStep, type Step, type Steps } from './adapter.ts';

type Started = { readonly _tag: 'Started'; readonly session: string };

interface NativeJob {
  readonly id: string;
  readonly kind: 'command' | 'agent' | 'other';
  readonly title: string;
  readonly call?: string;
  readonly status: 'running' | JobStatus;
}

type Own<Out, E> =
  | {
      readonly _tag: 'Run';
      readonly session: string;
      readonly run: Stream.Stream<Out, E>;
    }
  | { readonly _tag: 'Out'; readonly session: string; readonly out: Out }
  | { readonly _tag: 'Job'; readonly session: string; readonly job: NativeJob }
  | {
      readonly _tag: 'Gone';
      readonly session: string;
      readonly error?: string;
    };

export interface Translation<Out, E> {
  readonly steps: (outs: Stream.Stream<Out, E | AgentError>) => Steps;
  readonly listen: (
    listen: Effect.Effect<Stream.Stream<Own<Out, E>>, never, Scope.Scope>,
  ) => Effect.Effect<Stream.Stream<OwnStep>, never, Scope.Scope>;
}

const isStarted = (out: { readonly _tag: string }): out is Started =>
  out._tag === 'Started';

export const makeTranslation = <Out extends { readonly _tag: string }, E>(
  make: (session: string) => (out: Out) => Step,
  asAgentError: (error: E | AgentError) => AgentError,
): Translation<Out, E> => {
  const translators = new Map<string, (out: Out) => Step>();

  const translate = (session: string, out: Out): Step => {
    const found = translators.get(session) ?? make(session);
    translators.set(session, found);
    return found(out);
  };

  const steps = (outs: Stream.Stream<Out, E | AgentError>): Steps =>
    Stream.suspend(() => {
      let session = '';
      return outs.pipe(
        Stream.map((out) => {
          if (isStarted(out)) session = out.session;
          return translate(session, out);
        }),
        Stream.takeUntil(
          (step) => step._tag === 'Started' && step.joined === true,
        ),
        Stream.mapError(asAgentError),
      );
    });

  const ownStep = (own: Own<Out, E>): OwnStep => {
    const { session } = own;
    switch (own._tag) {
      case 'Run':
        return OwnStep.Run({ session, run: steps(own.run) });
      case 'Out':
        return OwnStep.Step({ session, step: translate(session, own.out) });
      case 'Job': {
        const { status, ...job } = own.job;
        return OwnStep.Job({ session, job, status });
      }
      case 'Gone':
        translators.delete(session);
        return OwnStep.Gone({
          session,
          ...(own.error === undefined ? {} : { error: own.error }),
        });
    }
  };

  return { steps, listen: Effect.map((owns) => Stream.map(owns, ownStep)) };
};
