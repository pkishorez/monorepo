import { ChatShape, init, updates, workers } from './logic/index.ts';

export const Chat = ChatShape.build({ init, on: updates, workers });
