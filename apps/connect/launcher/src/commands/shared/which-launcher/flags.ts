import { Option } from 'effect';
import { Flag } from 'effect/cli';

export const env = Flag.String('env').pipe(
  Flag.withDefault('production'),
  Flag.withDescription('Which Connect: production, staging, pr173 or local'),
);

export const folder = Flag.String('folder').pipe(
  Flag.optional,
  Flag.map(Option.getOrUndefined),
  Flag.withDescription(
    'Keeps a separate Connect in this folder, with a sign-in and Apps of its own',
  ),
);
