import { Data } from 'effect';

export class ComputerStopped extends Data.TaggedError('ComputerStopped')<{}> {
  override readonly message =
    'This computer was stopped. Run npx @kestack/connect on it to start it again.';
}

export class NotChoosable extends Data.TaggedError('NotChoosable')<{
  readonly why: string;
}> {
  override get message() {
    return this.why;
  }
}

export class ComputerUnknown extends Data.TaggedError('ComputerUnknown')<{}> {
  override readonly message =
    'This computer has not checked in. Run npx @kestack/connect on it.';
}
