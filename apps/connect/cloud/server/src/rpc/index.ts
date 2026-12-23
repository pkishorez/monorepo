import { handlersForConnectServer } from './for-connect-server/index.ts';
import { handlersForCloudUi } from './for-cloud-ui/index.ts';
import { handlersForLauncher } from './for-launcher/index.ts';

export const handlersForEveryPart = (
  ...given: Parameters<typeof handlersForLauncher>
) => [
  handlersForLauncher(...given),
  handlersForConnectServer(...given),
  handlersForCloudUi(...given),
];
