import { MANAGED, tagsOf } from '../route/index.ts';
import type { Metadata, Routes, Tag } from '../route/index.ts';
import type { RouterModel } from '../router/index.ts';

export const metadataAt = (routes: Routes<any>, model: RouterModel): Metadata =>
  routes.metadata(model.entries[model.at]!.route as never, (url) => {
    const loaded = model.data[url];
    return loaded?._tag === 'Ready' ? loaded.value : undefined;
  });

export interface PageHead {
  readonly title: string | undefined;
  readonly tags: ReadonlyArray<Tag>;
  readonly key: string;
}

export const headOf = (routes: Routes<any>, model: RouterModel): PageHead => {
  const metadata = metadataAt(routes, model);
  const tags = tagsOf(metadata);
  return {
    title: metadata.title,
    tags,
    key: JSON.stringify([metadata.title, tags]),
  };
};

export const writeHead = ({ title, tags }: PageHead): void => {
  if (title !== undefined) document.title = title;
  for (const old of document.head.querySelectorAll(`[${MANAGED}]`))
    old.remove();
  for (const { tag, attributes } of tags) {
    const element = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes))
      element.setAttribute(name, value);
    document.head.appendChild(element);
  }
};
