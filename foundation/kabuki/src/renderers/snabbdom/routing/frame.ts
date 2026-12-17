import type { LiveInstance } from '../../../core/index.ts';
import { outsideMount } from '../../../shared/routing/mount/index.ts';
import type {
  ErrorProps,
  Frame,
  Joined,
  TreeParts,
} from '../../../shared/routing/mount/index.ts';
import type { RouterModel } from '../../../shared/routing/router/index.ts';
import type { VNode } from 'snabbdom';
import { keyFor } from '../view/index.ts';
import type { Drawn, Part } from '../view/index.ts';

type Layout<Match> = (page: {
  readonly match: Match;
  readonly children: VNode;
}) => Drawn;

export interface Parts extends TreeParts {
  readonly layout: Layout<this['Match']>;
  readonly error: (failed: ErrorProps) => Drawn;
  readonly notFound: (lost: { readonly path: string }) => Drawn;
  readonly pending: Drawn;
}

export type RouteView = (instance: LiveInstance<any>) => VNode;

export type JoinedRoute = Joined<Parts, RouteView>;

export interface RouterFrame extends Frame {
  readonly notFound: Parts['notFound'];
  readonly router: LiveInstance<any>;
}

export interface Here {
  readonly instance: LiveInstance<any>;
  readonly route: JoinedRoute;
  drew: boolean;
}

export const FRAME = keyFor<RouterFrame>('the mounted Router');
export const HERE = keyFor<Here>('the Route drawn here');

export const frameAt = (part: Part, what: string): RouterFrame => {
  const frame = part.find(FRAME);
  if (!frame) throw outsideMount(what);
  return frame;
};

export const modelOf = (frame: RouterFrame): RouterModel =>
  frame.router.model as RouterModel;
