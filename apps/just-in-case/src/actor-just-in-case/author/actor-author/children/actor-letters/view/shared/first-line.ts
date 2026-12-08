import { plainTextOf } from '@kestack/web-platform/ui/blocks/markdown';

export const firstLineOf = (body: string) =>
  plainTextOf(body)
    .split('\n')
    .find((line) => line.trim() !== '') ?? '';
