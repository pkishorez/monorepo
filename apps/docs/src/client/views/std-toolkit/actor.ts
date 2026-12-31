import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

export const StdToolkit = Actor.define('StdToolkit', {}).build({});

export const TopicPage = Actor.define('TopicPage', {
  props: { topic: Schema.String },
}).build({});
