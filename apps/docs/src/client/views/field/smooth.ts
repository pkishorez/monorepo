import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

export function smoothScroll(): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    return () => {};
  const lenis = new Lenis({
    autoRaf: true,
    lerp: 0.12,
    smoothWheel: true,
    syncTouch: false,
    allowNestedScroll: true,
    autoToggle: true,
    anchors: true,
    stopInertiaOnNavigate: true,
  });
  return () => lenis.destroy();
}
