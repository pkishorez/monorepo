import { SessionFlowsView } from '../actor-app/children/shared/actor-session-flows/index.js';

export const kabukiAppPage = {
  view: SessionFlowsView,
  props: ({ params }: { readonly params: { readonly name: string } }) => ({
    name: params.name,
  }),
};
