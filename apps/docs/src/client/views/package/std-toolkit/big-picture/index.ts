import type { Lesson } from '../../../shared/story/index.ts';
import { aBigChange } from './lessons/a-big-change/index.ts';
import { aWrongChange } from './lessons/a-wrong-change/index.ts';
import { addAProject } from './lessons/add-a-project/index.ts';
import { anotherDatabase } from './lessons/another-database/index.ts';
import { findByProject } from './lessons/find-by-project/index.ts';
import { onAScreen } from './lessons/on-a-screen/index.ts';
import { saveATask } from './lessons/save-a-task/index.ts';

export const bigPicture: readonly Lesson[] = [
  saveATask,
  addAProject,
  findByProject,
  aWrongChange,
  aBigChange,
  anotherDatabase,
  onAScreen,
];
