import { Data } from 'effect';

export class ComputerRemoved extends Data.TaggedError('ComputerRemoved')<{}> {}
