import { defineShell } from '@kestack/web-platform/shell/config';

export default defineShell({
  id: 'app.kishore.connect',
  name: 'Connect',
  url: 'https://connect.kishore.app',
  build: 5,
  minBuild: 1,
  mobile: { pages: 'web', allowNavigation: ['auth.kishore.app'] },
});
