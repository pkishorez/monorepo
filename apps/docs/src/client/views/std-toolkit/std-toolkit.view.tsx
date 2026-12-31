import { View } from '@kestack/kabuki/react';
import { StoryPage } from '../shared/story/index.ts';
import { StdToolkit } from './actor.ts';
import { bigPicture } from './big-picture/index.ts';

export default View.make(StdToolkit, () => (
  <StoryPage
    title="std-toolkit"
    story={bigPicture}
    later={['Workflow', 'Internals']}
  />
));
