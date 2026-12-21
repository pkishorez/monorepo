import { Data } from 'effect';

export class CannotPublish extends Data.TaggedError('CannotPublish')<{
  readonly why: string;
}> {
  override get message() {
    return this.why;
  }
}
