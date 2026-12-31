import { Migrations } from '@kestack/std-toolkit/migrations';
import { Board } from './table.ts';
import { BoardV1 } from './v1.ts';

export default Migrations.step(BoardV1, Board, {
  // One old task becomes a task and a person.
  tasks: ({ value }) => {
    const personId = value.person.toLowerCase();
    return {
      tasks: { taskId: value.taskId, personId, title: value.title },
      people: { personId, name: value.person },
    };
  },
});
