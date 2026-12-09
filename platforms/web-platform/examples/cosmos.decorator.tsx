import { GestureProvider } from '@kestack/use-gesture';
import type { ReactNode } from 'react';
import '../src/ui/styles.css';

/*
 * Every example on the new UI, with a Gesture Provider for its swipes. An
 * example fills the screen itself: resize Cosmos to a phone to see it as
 * one.
 */
export default function ExamplesDecorator({
  children,
}: {
  readonly children: ReactNode;
}) {
  return <GestureProvider>{children}</GestureProvider>;
}
