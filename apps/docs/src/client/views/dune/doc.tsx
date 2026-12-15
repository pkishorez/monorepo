import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { DUNE_CONTENTS } from '../../../content/index.ts';
import { DocsPage } from '../shared/index.ts';
import { DUNE } from './articles/index.ts';

const DuneDoc = Actor.define('DuneDoc', {
  props: { slug: Schema.Literals(DUNE_CONTENTS.slugs) },
}).build({});

export const DocView = View.make(DuneDoc, ({ props }) => (
  <DocsPage id="dune" slug={props.slug} page={DUNE[props.slug]} />
));
