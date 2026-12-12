# The story of effect-tracer

effect-tracer has one job: give what an Effect program says about itself
somewhere to go. The program already makes spans and logs. Here they are kept
in memory, or sent to a collector.

## The parts

```text
recorder             keeps spans and logs in memory, to read back
telemetry            sends spans, logs and metrics over OTLP
  dev-telemetry      sends spans and logs often, for local development
sequence             counts what happened, so it stays in order
```

## How they work together

Each of the three ways listens to the running program in Effect's own places:
its Tracer and its Logger. Each span and log takes the next number from
`sequence`, because many of them happen inside one millisecond.

`recorder` holds what it hears and gives it back as plain data. `telemetry`
hands it to the OpenTelemetry SDK. `dev-telemetry` uses `fetch` instead of the
SDK, so it runs in a browser too. It sends a span when it starts and again when
it ends, so a long one shows while it runs.

## The door

A part uses only the parts below it. One part is used from beside, so it is a
door, named in [monoverse.json](../monoverse.json):

- **sequence**: `recorder` and `telemetry` both count with it. There is one
  counter in a process. It holds that count, so it is not `shared`.

There are no exceptions.

## Why it does what it does

- **A log reads the span's clock.** Effect stamps spans with its Clock, and a
  log with `Date.now()`. Mixed, a log can sort before the span it was written
  in. So the recorder stamps both with the Clock.
- **Past `maxSpans`, a span is made but not recorded.** The spans inside it
  still need a parent.
- **A span whose parent was not recorded is a root.** Its parent may be past
  the limit, or outside what was recorded.
- **A missing collector never breaks the program.** The exporters swallow the
  error. So do the batch processors around them, because a processor fails a
  slow flush with a timer of its own.
- **dev-telemetry sends one request per URL.** OTLP lets one request hold many
  resource groups, so each record keeps its own resource and scope. A span that
  ends before its batch goes out replaces the record that said it was running.

## Where a change goes

| A change like this                       | goes here                 |
| ---------------------------------------- | ------------------------- |
| The recorder keeps a span's links        | `recorder`                |
| Another way to stop a recording          | `recorder`                |
| Metrics are sent less often              | `telemetry`               |
| Running spans are sent less often        | `telemetry/dev-telemetry` |
| What says which of two events came first | `sequence`                |
