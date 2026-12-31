import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

export const PackagePage = Actor.define('PackagePage', {
  props: { name: Schema.String },
}).build({});

export const LessonPage = Actor.define('LessonPage', {
  props: { name: Schema.String, lesson: Schema.String },
}).build({});
