import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { OpenTabs } from '../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../services/devtools-server/contract/index.js';

export const TabShape = Actor.define('Tab', {
  description: 'One app open in a browser, seen and controlled from here',
  requires: [DevtoolsServer, OpenTabs],
  props: { name: Schema.String },
  data: { open: OpenTabs.data },
  message: {},
});
