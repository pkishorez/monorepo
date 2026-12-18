import { View } from '@kestack/kabuki/react';
import { WorktreeShape, init, updates, workers } from './logic/index.js';
import { Body } from './view/index.js';

export const Worktree = WorktreeShape.build({ init, on: updates, workers });

export const WorktreeView = View.make(Worktree, (self) => <Body {...self} />);
