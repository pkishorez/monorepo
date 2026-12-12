import type { ComponentType } from 'react';
import type { MDXProps } from 'mdx/types';

export type Page = {
  readonly Content: ComponentType<MDXProps>;
  readonly headings: ReadonlyArray<Heading>;
};

export type Heading = {
  readonly id: string;
  readonly title: string;
  readonly depth: 2 | 3;
};

export const page = (
  Content: ComponentType<MDXProps>,
  headings: ReadonlyArray<Heading>,
): Page => ({ Content, headings });
