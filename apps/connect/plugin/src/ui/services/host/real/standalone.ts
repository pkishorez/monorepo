import { Effect, Layer, Stream } from 'effect';
import {
  HostRefused,
  type HostState,
  noPhone,
  zeroInsets,
} from '@kestack/connect-protocol/frame';
import { pageOfHost } from '@kestack/connect-protocol/forward';
import { directFetch } from '../../../shared/index.js';
import { type AgentHost, Host } from '../contract/index.js';

export const STANDALONE_STATE: HostState = {
  insets: zeroInsets,
  offers: noPhone,
  downloads: [],
  links: [],
};

const notFramed = Effect.fail(
  new HostRefused({ why: 'Not running inside Connect' }),
);

const notFramedStream = Stream.fail(
  new HostRefused({ why: 'Agents need Connect: open this app from it' }),
);

const noAgentHere = Effect.fail(
  new HostRefused({ why: 'Agents need Connect: open this app from it' }),
);

export const refusingAgent: AgentHost = {
  choices: noAgentHere,
  chats: noAgentHere,
  start: () => notFramedStream,
  send: () => notFramedStream,
  open: () => notFramedStream,
  respond: () => noAgentHere,
  cancel: () => noAgentHere,
  notes: () => noAgentHere,
};

export const pageHere = () => {
  const host = globalThis.location?.hostname;
  return host === undefined ? null : pageOfHost(host);
};

export const standaloneHost = (onReady?: () => void): Layer.Layer<Host> =>
  Layer.succeed(
    Host,
    Host.of({
      framed: false,
      agent: refusingAgent,
      fetch: directFetch,
      page: Effect.sync(() => pageHere()),
      state: Stream.make(STANDALONE_STATE),
      offers: Effect.succeed(noPhone),
      ready: Effect.sync(() => onReady?.()),
      setFills: () => Effect.void,
      feel: () => Effect.void,
      notify: () => Effect.void,
      links: Stream.empty,
      takeLink: () => Effect.void,
      downloads: Stream.make([]),
      download: () => notFramed,
      readDownload: () => notFramed,
      removeDownload: () => Effect.void,
      installed: Stream.make(null),
      checkForUpdate: notFramed,
      updateNow: notFramed,
      openSettings: () => notFramed,
    }),
  );
