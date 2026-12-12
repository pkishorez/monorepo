import { GestureProvider } from '@kestack/use-gesture';
import type { ReactNode } from 'react';
import '../src/ui/styles.css';

export default function ExamplesDecorator({
  children,
}: {
  readonly children: ReactNode;
}) {
  return <GestureProvider>{children}</GestureProvider>;
}
