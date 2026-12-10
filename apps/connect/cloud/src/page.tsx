import {
  bootPage,
  pageChrome,
  PageFrame,
  SHARED,
} from './plugin-page/index.ts';

import './plugin-page/styles.css';

const root = document.getElementById('root');

if (root !== null)
  void bootPage({ root, Frame: PageFrame, chrome: pageChrome, shared: SHARED });
