export type Doc<S extends string = string> = {
  readonly slug: S;
  readonly title: string;
  readonly summary: string;
};

export type Group<S extends string = string> = {
  readonly title?: string;
  readonly docs: ReadonlyArray<Doc<S>>;
};

export type Section<S extends string = string> = {
  readonly title: string;
  readonly path?: string;
  readonly groups: ReadonlyArray<Group<S>>;
};

export type FullScreen = {
  readonly title: string;
  readonly summary: string;
  readonly href: string;
  readonly after: string;
};

export type Written = ReadonlyArray<{
  readonly title: string;
  readonly path?: string;
  readonly groups: ReadonlyArray<{
    readonly title?: string;
    readonly docs: ReadonlyArray<{
      readonly slug: string;
      readonly title: string;
      readonly summary: string;
    }>;
  }>;
}>;

export type SlugOf<T extends Written> =
  T[number]['groups'][number]['docs'][number]['slug'];

export type Contents<S extends string = string> = {
  readonly sections: ReadonlyArray<Section<S>>;
  readonly parts: ReadonlyArray<Section<S>>;
  readonly docs: ReadonlyArray<Doc<S>>;
  readonly slugs: readonly [S, ...Array<S>];
  readonly fullScreen?: FullScreen;
  docOf(slug: S): Doc<S>;
  sectionOf(slug: S): Section<S>;
  groupOf(slug: S): Group<S>;
};

export const contents = <T extends Written>(
  table: T,
  fullScreen?: FullScreen,
): Contents<SlugOf<T>> => {
  type S = SlugOf<T>;
  const sections = table as unknown as ReadonlyArray<Section<S>>;
  const docs = sections.flatMap((section) =>
    section.groups.flatMap((group) => group.docs),
  );
  const sectionOf = (slug: S) =>
    sections.find((section) =>
      section.groups.some((group) =>
        group.docs.some((doc) => doc.slug === slug),
      ),
    )!;
  return {
    sections,
    parts: sections.filter((section) => section.path !== undefined),
    docs,
    slugs: docs.map((doc) => doc.slug) as unknown as readonly [S, ...Array<S>],
    ...(fullScreen ? { fullScreen } : {}),
    docOf: (slug) => docs.find((doc) => doc.slug === slug)!,
    sectionOf,
    groupOf: (slug) =>
      sectionOf(slug).groups.find((group) =>
        group.docs.some((doc) => doc.slug === slug),
      )!,
  };
};

export const anchor = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
