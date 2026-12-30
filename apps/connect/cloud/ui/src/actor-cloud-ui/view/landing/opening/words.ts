export type Step = 'finding' | 'away' | 'getting' | 'opening' | 'ready';

export const words = (step: Step, part: number | null) => {
  switch (step) {
    case 'finding':
      return 'Finding your Computers…';
    case 'away':
      return 'Cloud can’t be reached. Trying again…';
    case 'getting':
      return part === null
        ? 'Getting Connect…'
        : `Getting Connect… ${Math.round(part * 100)}%`;
    case 'opening':
    case 'ready':
      return 'Opening Connect…';
  }
};

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
