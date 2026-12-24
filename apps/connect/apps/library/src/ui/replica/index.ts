import { Layer } from 'effect';
import { Picture, ToolsOn, VideoNotes } from './details.ts';
import { LastAdded, Positions } from './device.ts';
import { Videos } from './videos.ts';

export { DeleteVideo } from './delete.ts';
export { Picture, ToolsOn, VideoNotes } from './details.ts';
export {
  LastAdded,
  LastChoice,
  Positions,
  PositionsOn,
  rememberChoice,
} from './device.ts';
export {
  AddVideo,
  ChangeSettings,
  libraryServer,
  RetryVideo,
  VideoList,
  Videos,
} from './videos.ts';

export const replicaLayer = Layer.mergeAll(
  VideoNotes.layer,
  Picture.layer,
  ToolsOn.layer,
  LastAdded.layer,
  Positions.layer,
).pipe(Layer.provideMerge(Videos.layer));
