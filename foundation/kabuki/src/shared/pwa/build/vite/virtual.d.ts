declare module 'virtual:kabuki/pwa/build' {
  import type { WorkerBuildInfo } from '../config/index.ts';
  const info: WorkerBuildInfo;
  export default info;
}

declare module 'virtual:kabuki/pwa/client' {
  import type { ClientBuildInfo } from '../config/index.ts';
  const info: ClientBuildInfo;
  export default info;
  export const included: boolean;
}
