import { useEffect, useEffectEvent, useState } from 'react';
import { droppedIn, pastedIn } from './given.ts';
import type { GivenFiles } from './given.ts';

const hasFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes('Files') === true;

export const useGivenFiles = (
  isOn: boolean,
  onGiven: (given: GivenFiles) => void,
) => {
  const [isOver, setOver] = useState(false);
  const give = useEffectEvent(onGiven);
  useEffect(() => {
    if (!isOn) return;
    const stop = new AbortController();
    const on = <K extends keyof DocumentEventMap>(
      name: K,
      hear: (event: DocumentEventMap[K]) => void,
    ) => document.addEventListener(name, hear, { signal: stop.signal });
    on('dragover', (event) => {
      if (!hasFiles(event) || event.dataTransfer === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setOver(true);
    });
    on('dragleave', ({ relatedTarget }) => {
      if (relatedTarget === null) setOver(false);
    });
    on('drop', (event) => {
      setOver(false);
      if (!hasFiles(event) || event.dataTransfer === null) return;
      event.preventDefault();
      give(droppedIn(event.dataTransfer));
    });
    on('paste', (event) => {
      if (event.clipboardData === null) return;
      const given = pastedIn(event.clipboardData, new Date());
      if (given === null) return;
      event.preventDefault();
      give(given);
    });
    return () => {
      stop.abort();
      setOver(false);
    };
  }, [isOn]);
  return isOver;
};
