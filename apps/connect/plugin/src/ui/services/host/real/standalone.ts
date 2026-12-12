import { Effect, Layer, Stream } from 'effect';
import {
  HostRefused,
  type HostState,
  noPhone,
  zeroInsets,
} from '@kestack/connect-protocol/frame';
import { Host } from '../contract/index.js';

const STANDALONE_STATE: HostState = {
  insets: zeroInsets,
  offers: noPhone,
  downloads: [],
  links: [],
};

const notFramed = Effect.fail(
  new HostRefused({ why: 'Not running inside Connect' }),
);

export const standaloneHost = (onReady?: () => void): Layer.Layer<Host> =>
  Layer.succeed(
    Host,
    Host.of({
      framed: false,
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
    }),
  );
