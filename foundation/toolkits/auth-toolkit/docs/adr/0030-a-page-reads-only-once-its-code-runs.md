# 30. A page reads only once its code runs

Date: 2026-12-15

## Status

Accepted. Replaces the read that starts in the head in
[ADR 0028](./0028-the-app-shell-draws-the-page-frame-and-reads-early.md).

## Context

A script in the Shell's head started the opened page's Pages API request, and
the page's first read took it from `window`. The script kept its own copy of
each page's API address and query fields, beside the code that makes the real
request, and nothing checked that the two agreed.

Two general answers were weighed. Kabuki could write such a script for any
read, or draw a page on the server for each request. Both put data fetching
into Kabuki's Router and Start, and only these pages would use it.

## Decision

- **The head starts no request.** A page reads the Pages API through its
  Replica Single, once its code runs, and no other way.
- **Kabuki gets no early read and no per-request server drawing** for these
  pages. A later need is met by a proper abstraction or not at all.

## Consequences

- There is one place that says what a page asks for.
- A first visit waits for the code and then for the Pages API, one after the
  other. The Shell still paints the frame, the Brand and the placeholder
  before any code runs.
