import { Context } from 'effect';
import type { Stream } from 'effect';

export class Pointer extends Context.Service<
  Pointer,
  { readonly isTouch: Stream.Stream<boolean> }
>()('ConnectUi/service/Pointer') {}
