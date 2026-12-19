import { Data } from 'effect';

export class ComputerStopped extends Data.TaggedError('ComputerStopped')<{}> {
  override readonly message =
    'This computer was stopped. Run npx @kestack/connect on it to start it again.';
}
