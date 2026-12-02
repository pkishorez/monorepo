import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { useToday } from './calendar.ts';
import { HabitList } from './habit-list.tsx';
import { HabitPage } from './habit-page.tsx';
import { useLive, useSandbox } from './sandbox.ts';

const HABIT_PATH = /^\/h\/([^/]+)$/;

export function App() {
  const { state } = useSandbox();
  const today = useToday();
  const habits = useLive((api) => api.Watch(), []);
  const open = HABIT_PATH.exec(state.path)?.[1] ?? null;
  if (habits.value === undefined)
    return (
      <div className="grid h-full place-items-center">
        {habits.failed === null ? (
          <Spinner />
        ) : (
          <p className="text-body text-muted-foreground">{habits.failed}</p>
        )}
      </div>
    );
  return open === null ? (
    <HabitList habits={habits.value} today={today} />
  ) : (
    <HabitPage
      key={open}
      habit={habits.value.find((habit) => habit.id === open) ?? null}
      today={today}
    />
  );
}
