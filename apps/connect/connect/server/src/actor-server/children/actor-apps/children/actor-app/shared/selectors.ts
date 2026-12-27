import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppShape } from '../shape.ts';

type App = Pick<InstanceOf<typeof AppShape>, 'model' | 'state' | 'props'>;
type State = App['state'];

export const currentStart = (state: State) =>
  state._tag === 'Starting' || state._tag === 'Running' ? state.start : null;

export const listeningPort = (state: State, start: number) =>
  (state._tag === 'Starting' || state._tag === 'Running') &&
  state.start === start
    ? state.port
    : null;

export const isDownloadWanted = ({
  state,
  props,
}: Pick<App, 'state' | 'props'>) =>
  state._tag === 'Downloading' || state.sha256 !== props.server.sha256;

export const waitAfter = (
  { again, longest }: App['model']['pace'],
  tries: number,
) => (tries === 0 ? 0 : Math.min(again * 2 ** (tries - 1), longest));
