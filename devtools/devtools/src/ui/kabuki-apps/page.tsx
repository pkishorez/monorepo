import { SessionInspectorView } from '../actor-app/children/shared/actor-session-inspector/index.js';

export const kabukiAppPage = {
  view: SessionInspectorView,
  props: ({ params }: { readonly params: { readonly name: string } }) => ({
    name: params.name,
  }),
};
