import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KABUKI_CONTENTS } from '../../../content/index.ts';
import { DocsPage } from '../shared/index.ts';
import { KABUKI } from './articles/index.ts';

const KabukiDoc = Actor.define('KabukiDoc', {
  props: { slug: Schema.Literals(KABUKI_CONTENTS.slugs) },
}).build({});

export const DocView = View.make(KabukiDoc, ({ props }) => (
  <DocsPage id="kabuki" slug={props.slug} page={KABUKI[props.slug]} />
));
