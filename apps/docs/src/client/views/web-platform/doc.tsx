import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { WEB_PLATFORM_CONTENTS } from '../../../content/index.ts';
import { DocsPage } from '../shared/index.ts';
import { WEB_PLATFORM } from './articles/index.ts';

const WebPlatformDoc = Actor.define('WebPlatformDoc', {
  props: { slug: Schema.Literals(WEB_PLATFORM_CONTENTS.slugs) },
}).build({});

export const DocView = View.make(WebPlatformDoc, ({ props }) => (
  <DocsPage
    id="web-platform"
    slug={props.slug}
    page={WEB_PLATFORM[props.slug]}
  />
));
