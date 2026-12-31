import { useState } from 'react';

export const useWasOpen = (isOpen: boolean) => {
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen && !wasOpen) setWasOpen(true);
  return wasOpen || isOpen;
};
