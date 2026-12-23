import { Context } from 'effect';
import type { Stream } from 'effect';
import type { SafeArea } from '@kestack/connect-contracts/cloud-ui/for-app-ui';

export class ScreenEdges extends Context.Service<
  ScreenEdges,
  { readonly covering: (element: HTMLElement) => Stream.Stream<SafeArea> }
>()('CloudUi/service/ScreenEdges') {}

export type { SafeArea };
