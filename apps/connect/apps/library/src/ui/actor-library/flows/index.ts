import { Flow } from '@kestack/kabuki/fake';
import {
  addsBees,
  addsWithoutTool,
  computersGo,
  deletesIt,
  downloadBreaks,
  installsTool,
  isMade,
  keepsIt,
  keepsWhole,
  opensBees,
  opensLibrary,
  opensWithoutTool,
  readsTranscript,
  triesAgain,
} from './steps.ts';

const theBees = [opensLibrary, addsBees, isMade, opensBees] as const;

export const flows = {
  adding: Flow.group('Adding a video', {
    first: Flow.make('Adds the first one, and reads what is said in it', [
      ...theBees,
      readsTranscript,
    ]),
    trouble: Flow.group('Trouble', {
      download: Flow.make('The download breaks off, and is tried again', [
        opensLibrary,
        addsBees,
        downloadBreaks,
        triesAgain,
      ]),
      tool: Flow.make('A program is missing, until it is installed', [
        opensWithoutTool,
        addsWithoutTool,
        installsTool,
      ]),
    }),
  }),
  one: Flow.group('The page of a video', {
    keeps: Flow.make('Keeps it here, and has it while its Computer is away', [
      ...theBees,
      keepsIt,
      computersGo,
    ]),
    changes: Flow.make('Has it whole after all, and deletes it', [
      ...theBees,
      keepsWhole,
      deletesIt,
    ]),
  }),
};
