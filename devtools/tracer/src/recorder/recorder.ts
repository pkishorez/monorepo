import {
  Cause,
  Clock,
  Effect,
  Exit,
  Layer,
  Logger,
  Option,
  References,
  Tracer,
} from 'effect';
import type { Fiber } from 'effect';
import { nextSequence } from '../sequence/index.js';

const DEFAULT_MAX_SPANS = 2_000;

/** A value captured from a trace after JSON-compatible normalization. */
export type TraceValue =
  | string
  | number
  | boolean
  | null
  | readonly TraceValue[]
  | { readonly [key: string]: TraceValue };

export type TraceLogLevel =
  | 'Fatal'
  | 'Error'
  | 'Warn'
  | 'Info'
  | 'Debug'
  | 'Trace';

/** A span's lifecycle state. */
export type CapturedSpanStatus =
  | 'error'
  | 'interrupted'
  | 'running'
  | 'success'
  | 'unset';

/** An event captured during a span. */
export interface CapturedEvent {
  readonly name: string;
  readonly timestamp: number;
  readonly attributes: Readonly<Record<string, TraceValue>>;
}

/** A log captured while the recorder is installed. */
export interface CapturedLog {
  /** Stable identity for this log, assigned in arrival order. */
  readonly id: string;
  readonly sequence: number;
  readonly spanId: string | null;
  readonly timestamp: number;
  readonly level: TraceLogLevel;
  readonly message: TraceValue;
  readonly annotations: Readonly<Record<string, TraceValue>>;
}

/** A span captured from a running Effect program. */
export interface CapturedSpan {
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId: string | null;
  readonly name: string;
  readonly sequence: number;
  /** Milliseconds since the epoch. */
  readonly startTime: number;
  /** Milliseconds since the epoch, or `null` while the span is still running. */
  readonly endTime: number | null;
  readonly status: CapturedSpanStatus;
  readonly attributes: Readonly<Record<string, TraceValue>>;
  readonly events: readonly CapturedEvent[];
}

/** A snapshot of everything captured by a recorder. */
export interface CapturedTrace {
  readonly spans: readonly CapturedSpan[];
  readonly logs: readonly CapturedLog[];
  /** Whether the span limit was reached and later spans were dropped. */
  readonly truncated: boolean;
}

export interface TraceRecorderOptions {
  /**
   * Stops recording after this many spans, 2000 unless set.
   *
   * A loop wrapped in `Effect.withSpan` would otherwise use up the memory.
   */
  readonly maxSpans?: number;
  /** Called as each span ends, for consumers that stream spans while the program runs. */
  readonly onSpanEnd?: (span: CapturedSpan) => void;
  /** Called as each log is emitted, for consumers that stream logs while the program runs. */
  readonly onLog?: (log: CapturedLog) => void;
  /** Called once, when `maxSpans` is first exceeded. */
  readonly onTruncated?: (limit: number) => void;
  /**
   * Writes a value JSON cannot hold as text, `String` unless set.
   *
   * A caller with a richer formatter, such as Vitest's `stringify`, keeps its
   * own output this way.
   */
  readonly formatValue?: (value: unknown) => string;
  /**
   * Makes `snapshot` throw while any span is still running, `false` unless set.
   *
   * It suits a test, where an open span at the end means the recording is wrong.
   * A live view leaves it off and reads `status: 'running'` instead.
   */
  readonly requireFinishedSpans?: boolean;
}

export interface TraceRecorder {
  /** Records the spans and logs made anywhere inside an Effect, and nothing outside it. */
  readonly instrument: <A, E, R>(
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E, R>;
  /** Records every Effect a Runtime runs, without wrapping each one in `instrument`. */
  readonly layer: Layer.Layer<never>;
  /** Gives everything recorded so far, at any time, even while the program runs. */
  readonly snapshot: () => CapturedTrace;
}

type NativeSpanOptions = ConstructorParameters<typeof Tracer.NativeSpan>[0];

const unrecordedSpan = (options: NativeSpanOptions) =>
  new Tracer.NativeSpan(options);

class RecordedSpan extends Tracer.NativeSpan {
  readonly sequence: number;
  readonly #onEnd: (span: RecordedSpan) => void;

  constructor(
    options: NativeSpanOptions,
    sequence: number,
    onEnd: (span: RecordedSpan) => void,
  ) {
    super(options);
    this.sequence = sequence;
    this.#onEnd = onEnd;
  }

  override end(endTime: bigint, exit: Exit.Exit<unknown, unknown>): void {
    super.end(endTime, exit);
    this.#onEnd(this);
  }
}

export function makeTraceRecorder(
  options: TraceRecorderOptions = {},
): TraceRecorder {
  const {
    maxSpans = DEFAULT_MAX_SPANS,
    onSpanEnd,
    onLog,
    onTruncated,
    formatValue = String,
    requireFinishedSpans = false,
  } = options;

  const spans: RecordedSpan[] = [];
  const logs: CapturedLog[] = [];
  let truncated = false;

  const toValue = (value: unknown): TraceValue =>
    traceValue(value, formatValue);

  const tracer = Tracer.make({
    span(spanOptions) {
      if (spans.length >= maxSpans) {
        if (!truncated) {
          truncated = true;
          onTruncated?.(maxSpans);
        }
        return unrecordedSpan(spanOptions);
      }
      const span = new RecordedSpan(spanOptions, nextSequence(), (ended) => {
        onSpanEnd?.(normalizeSpan(ended, toValue));
      });
      spans.push(span);
      return span;
    },
  });

  const logger = Logger.make<unknown, void>((logOptions) => {
    const level = logLevel(logOptions.logLevel);
    if (level === null) return;
    const sequence = nextSequence();
    const log: CapturedLog = {
      id: `log-${sequence}`,
      sequence,
      spanId: logOptions.fiber.cache.span?.spanId ?? null,
      timestamp: nanosToMillis(
        spanClockOf(logOptions.fiber).currentTimeNanosUnsafe(),
      ),
      level,
      message: toValue(
        Array.isArray(logOptions.message) && logOptions.message.length === 1
          ? logOptions.message[0]
          : logOptions.message,
      ),
      annotations: Object.fromEntries(
        Object.entries(
          logOptions.fiber.getRef(References.CurrentLogAnnotations),
        ).map(([key, value]) => [key, toValue(value)]),
      ),
    };
    logs.push(log);
    onLog?.(log);
  });

  const snapshot = (): CapturedTrace => {
    if (requireFinishedSpans) {
      for (const span of spans) {
        if (span.status._tag === 'Started') {
          throw namedError(
            'IncompleteTrace',
            `Span "${span.name}" did not finish inside the recorded Effect`,
          );
        }
      }
    }
    const normalized = parentsFirst(
      spans.map((span) => normalizeSpan(span, toValue)),
    );
    const recordedIds = new Set(normalized.map(({ spanId }) => spanId));
    return {
      spans: normalized,
      logs: logs
        .map((log) => ({
          ...log,
          spanId:
            log.spanId !== null && recordedIds.has(log.spanId)
              ? log.spanId
              : null,
        }))
        .sort(
          (left, right) =>
            left.timestamp - right.timestamp || left.sequence - right.sequence,
        ),
      truncated,
    };
  };

  return {
    instrument: (effect) =>
      effect.pipe(
        Effect.withTracer(tracer),
        Effect.provide(Logger.layer([logger])),
      ),
    layer: Layer.mergeAll(
      Layer.succeed(Tracer.Tracer, tracer),
      Logger.layer([logger]),
    ),
    snapshot,
  };
}

function logLevel(level: string): TraceLogLevel | null {
  switch (level) {
    case 'Fatal':
    case 'Error':
    case 'Warn':
    case 'Info':
    case 'Debug':
    case 'Trace':
      return level;
    default:
      return null;
  }
}

function normalizeSpan(
  span: RecordedSpan,
  toValue: (value: unknown) => TraceValue,
): CapturedSpan {
  const status = span.status;
  const running = status._tag === 'Started';
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    parentSpanId: Option.match(span.parent, {
      onNone: () => null,
      onSome: (parent) => parent.spanId,
    }),
    name: span.name,
    sequence: span.sequence,
    startTime: nanosToMillis(status.startTime),
    endTime: running ? null : nanosToMillis(status.endTime),
    status: running
      ? 'running'
      : Exit.isSuccess(status.exit)
        ? 'success'
        : Cause.hasInterruptsOnly(status.exit.cause)
          ? 'interrupted'
          : 'error',
    attributes: Object.fromEntries(
      [...span.attributes].map(([key, value]) => [key, toValue(value)]),
    ),
    events: span.events.map(([name, timestamp, attributes]) => ({
      name,
      timestamp: nanosToMillis(timestamp),
      attributes: Object.fromEntries(
        Object.entries(attributes).map(([key, value]) => [key, toValue(value)]),
      ),
    })),
  };
}

function spanClockOf(fiber: Fiber.Fiber<unknown, unknown>): Clock.Clock {
  return fiber.getRef(Clock.Clock);
}

function nanosToMillis(nanos: bigint): number {
  return Number(nanos) / 1_000_000;
}

function parentsFirst(spans: readonly CapturedSpan[]): CapturedSpan[] {
  const byId = new Map(spans.map((span) => [span.spanId, span]));
  const children = new Map<string | null, CapturedSpan[]>();
  for (const span of spans) {
    const parent = span.parentSpanId;
    const group = parent !== null && byId.has(parent) ? parent : null;
    children.set(group, [...(children.get(group) ?? []), span]);
  }
  const compare = (left: CapturedSpan, right: CapturedSpan) =>
    left.startTime - right.startTime || left.sequence - right.sequence;
  const ordered: CapturedSpan[] = [];
  const seen = new Set<string>();
  const visit = (span: CapturedSpan): void => {
    if (seen.has(span.spanId)) return;
    seen.add(span.spanId);
    ordered.push(span);
    for (const child of (children.get(span.spanId) ?? []).sort(compare)) {
      visit(child);
    }
  };
  for (const root of (children.get(null) ?? []).sort(compare)) visit(root);
  for (const span of [...spans].sort(compare)) visit(span);
  return ordered;
}

function traceValue(
  value: unknown,
  formatValue: (value: unknown) => string,
): TraceValue {
  try {
    const serialized = JSON.stringify(value);
    if (serialized !== undefined) return JSON.parse(serialized) as TraceValue;
  } catch {}
  return formatValue(value);
}

function namedError(name: string, message: string): Error {
  return Object.assign(new Error(message), { name });
}
