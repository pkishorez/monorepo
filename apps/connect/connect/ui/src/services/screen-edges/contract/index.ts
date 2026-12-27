import { Context } from 'effect';
import type { Stream } from 'effect';
import type { SafeArea } from '@kestack/connect-contracts/connect-ui/for-app-ui';

export class ScreenEdges extends Context.Service<
  ScreenEdges,
  { readonly covering: (element: HTMLElement) => Stream.Stream<SafeArea> }
>()('ConnectUi/service/ScreenEdges') {}

export type { SafeArea };
