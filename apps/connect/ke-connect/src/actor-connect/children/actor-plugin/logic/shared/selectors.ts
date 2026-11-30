import type { PluginStatus } from '../../../../../server/rpc/heartbeat/contract/index.js';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginShape } from './shape.js';

type State = InstanceOf<typeof PluginShape>['state'];

const MOST_DETAIL = 2000;

const detailOf = (text: string) =>
  text.length <= MOST_DETAIL ? text : `${text.slice(0, MOST_DETAIL - 1)}…`;

export const statusOf = (state: State): PluginStatus => {
  switch (state._tag) {
    case 'Downloading':
      return { state: 'Downloading', detail: null };
    case 'Starting':
      return {
        state: 'Starting',
        detail: state.step === null ? null : detailOf(state.step),
      };
    case 'Ready':
      return { state: 'Ready', detail: null };
    case 'Failed':
      return { state: 'Failed', detail: detailOf(state.why) };
  }
};
