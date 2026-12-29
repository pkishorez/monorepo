import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Loader } from '@kestack/web-platform/ui/components/loader';
import { Panel } from '../../../shared/panel/index.ts';

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

const TODOS = ['Water the plants', 'Call the dentist', 'Book the train'];

export function Opening() {
  const [opened, setOpened] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const load = async (ms: number) => {
    setIsLoading(true);
    await wait(ms);
    setIsLoading(false);
  };
  const open = (ms: number) => {
    setOpened((count) => count + 1);
    return load(ms);
  };
  return (
    <Panel>
      <div className="flex flex-col gap-4">
        <div className="h-64 overflow-clip rounded-xl border border-border">
          <Loader key={opened} isLoading={isLoading} label="Opening Todos">
            <ul aria-label="Todos" className="flex flex-col gap-3 p-4">
              {TODOS.map((todo) => (
                <li key={todo} className="text-control">
                  {todo}
                </li>
              ))}
            </ul>
          </Loader>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => open(200)}>
            Open quickly
          </Button>
          <Button variant="secondary" onClick={() => open(2500)}>
            Open slowly
          </Button>
          <Button variant="secondary" onClick={() => load(1500)}>
            Update
          </Button>
        </div>
      </div>
    </Panel>
  );
}
