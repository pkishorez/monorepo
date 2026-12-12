declare module 'virtual:web-platform/pwa/build' {
  import type { WorkerBuildInfo } from './contract/config/index.js';
  const info: WorkerBuildInfo;
  export default info;
}

declare module 'virtual:web-platform/pwa/client' {
  import type { ClientBuildInfo } from './contract/config/index.js';
  const info: ClientBuildInfo;
  export default info;
  export const included: boolean;
}
