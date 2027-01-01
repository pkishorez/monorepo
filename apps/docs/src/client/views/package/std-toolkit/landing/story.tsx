import { Figure, Section } from '../../../shared/landing/index.ts';
import {
  AgentScene,
  CheckScene,
  DatabaseScene,
  QuestionScene,
  ShapeScene,
  TableScene,
  TransactionScene,
} from './scenes/index.ts';

const NAME = <span className="whitespace-nowrap">std-toolkit</span>;

export function Story() {
  return (
    <>
      <Figure
        says="The same code, whichever database is behind it."
        seconds={[0.5, 0.5, 0.5]}
        Scene={DatabaseScene}
      />
      <Section title="Why would you need it?">
        <p>
          Saving data is easy on the first day. You pick a database, make a few
          tables, and write some queries.
        </p>
        <p>
          Then your app grows. A task needs a new field, but the old tasks do
          not have it. Someone wants to see their data in a new way. You want to
          use another database, and all your queries are written for this one.
        </p>
        <p>
          {NAME} takes care of these for you. To show how, we will use one small
          example: a to-do app. It has projects, like Trip and Home, and each
          project has tasks.
        </p>
      </Section>

      <Section title="How does it keep your data?">
        <p>
          In SQL, projects and tasks each get a table of their own. In
          {NAME}, everything lives in <strong>one table</strong>.
        </p>
        <p>
          That table is kept in groups. All your projects are one group. The
          tasks in Trip are another. So when you open Trip, your app reads one
          group, and has every task it needs.
        </p>
        <Figure
          says="Everything is in one table, and each group holds one kind of thing."
          seconds={[1.2]}
          Scene={TableScene}
        />
        <p>
          This idea is called <strong>single table design</strong>. It comes
          from DynamoDB, and {NAME} brings it to every database it runs on. We
          made one change: a group never mixes different things. So you always
          know what comes back.
        </p>
      </Section>

      <Section title="What goes into the table?">
        <p>
          Each kind of thing in your app is an <strong>entity</strong>. A task
          is an entity, and so is a project.
        </p>
        <p>
          For each one, you write down what it holds. A task has a title, a
          project and a day. This is its <strong>schema</strong>. Every task is
          checked against it when you save it, and again when you read it.
        </p>
        <Figure
          says="A task without a title never gets in."
          seconds={[0.8, 1.2]}
          Scene={CheckScene}
        />
        <p>
          Some things exist only once, like the settings of your app. They have
          a schema too, but there is nothing to search for.
        </p>
      </Section>

      <Section title="How do you find things again?">
        <p>
          You say what your app will ask. Which tasks are in Trip? Which tasks
          are due today? Each question like this is an{' '}
          <strong>access pattern</strong>.
        </p>
        <p>
          From that, {NAME} works out the right groups, and puts each task into
          them as you save it. When a task moves from today to Friday, it
          changes groups by itself.
        </p>
        <Figure
          says="The same tasks, grouped by what you ask."
          seconds={[0.8, 2.4]}
          Scene={QuestionScene}
        />
        <p>
          You do not need to know every question on the first day. Add one
          later, and the tasks you already saved are put into its groups too.
        </p>
      </Section>

      <Section title="How do you change things?">
        <p>
          You insert a task, get it, update it, or delete it. It works the same
          way for every entity, on every database.
        </p>
        <p>
          Sometimes two changes belong together. You finish a task, and its
          project now has one task less to do. If only one of them is saved,
          your app shows something wrong.
        </p>
        <p>
          A <strong>transaction</strong> saves them as one.
        </p>
        <Figure
          says="Both changes are saved, or neither is."
          seconds={[0.9, 1.4]}
          Scene={TransactionScene}
        />
      </Section>

      <Section title="What if your data needs a new shape?">
        <p>
          Your app is out, and people have saved tasks. Now each task should
          also say who does it. The old tasks cannot say that.
        </p>
        <p>
          So you add a new <strong>version</strong> of the schema, and say how
          to get there from the old one. Here, nobody does the task yet.
        </p>
        <Figure
          says="Old tasks take the new shape when your app reads them."
          seconds={[0.9, 0.8, 0.35, 0.35]}
          Scene={ShapeScene}
        />
        <p>
          Nothing has to stop while this happens. Old tasks stay as they are
          until you save them again.
        </p>
        <p>
          A bigger change, such as turning one row into many, needs a new
          version of the whole table. {NAME} writes the new rows beside the old
          ones, and your app switches only when all of them are there.
        </p>
      </Section>

      <Section title="What stops a bad change?">
        <p>
          Today, agents write code with you. And everyone makes mistakes, people
          and agents.
        </p>
        <p>
          So {NAME} keeps a <strong>snapshot</strong>: a small file that
          remembers every schema you shipped. One test compares your code with
          it. If a change would break tasks that are already saved, the test
          fails, and says why.
        </p>
        <Figure
          says="The agent reads why it failed, and adds a version instead."
          seconds={[1, 1.6, 1]}
          Scene={AgentScene}
        />
        <p>
          The table remembers its schemas too. So even if nobody runs the test,
          a table that must keep its data refuses the change.
        </p>
      </Section>

      <Section title="What does it not do?">
        <p>
          Your database will not <strong>join</strong> for you. To show a
          project with its tasks, you ask two questions, and put the answers
          together. Or you keep a copy in the browser with replica-toolkit, and
          join it there.
        </p>
        <p>
          It also does not check that one thing still points to another. Delete
          a project, and its tasks keep its id. Your app has to look after that.
        </p>
        <p>
          And it is made for apps, not for reports. To count all your tasks,
          your app reads them and counts them itself.
        </p>
        <p>
          So it is a good choice for an app with many small reads and writes,
          for one that keeps a copy in the browser, and for code that agents
          help you write. For big reports, or a lot of joins, choose SQL.
        </p>
      </Section>
    </>
  );
}
