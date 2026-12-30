import { defineMobile } from '@kestack/mobile-platform/config';
import { defineApp } from '@kestack/web-platform/config';

export default defineApp({
  id: 'app.kishore.connect',
  name: 'Connect',
  url: 'https://connect.kishore.app',
  mobile: defineMobile({ build: 11 }),
});
