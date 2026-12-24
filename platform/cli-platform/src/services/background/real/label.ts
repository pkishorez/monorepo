import { createHash } from 'node:crypto';

export const labelFor = ({
  app,
  environment,
  folder,
}: {
  readonly app: string;
  readonly environment: string;
  readonly folder: string | undefined;
}) =>
  [
    'kestack',
    app,
    environment,
    ...(folder === undefined
      ? []
      : [createHash('sha256').update(folder).digest('hex').slice(0, 8)]),
  ].join('-');
