import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { STD_TOOLKIT_CONTENTS } from '../../../content/index.ts';
import { DocsPage } from '../shared/index.ts';
import { STD_TOOLKIT } from './articles/index.ts';

const StdToolkitDoc = Actor.define('StdToolkitDoc', {
  props: { slug: Schema.Literals(STD_TOOLKIT_CONTENTS.slugs) },
}).build({});

export const DocView = View.make(StdToolkitDoc, ({ props }) => (
  <DocsPage id="std-toolkit" slug={props.slug} page={STD_TOOLKIT[props.slug]} />
));
