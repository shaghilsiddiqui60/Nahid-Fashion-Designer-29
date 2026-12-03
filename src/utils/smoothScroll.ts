import { useEffect } from 'react';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function smoothScrollTo(destinationY: number) {
  if (typeof window === 'undefined') return;
  const target = Math.max(0, destinationY);
  window.scrollTo({
    top: target,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

export function smoothScrollToElement(elementId: string, offset = 76) {
  if (typeof window === 'undefined') return;
  const el = document.getElementById(elementId);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  smoothScrollTo(top);
}

export function useGlobalSmoothScroll() {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleHashClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const hash = anchor.getAttribute('href');
      if (!hash || hash === '#') return;
      const targetEl = document.getElementById(hash.slice(1));
      if (!targetEl) return;
      e.preventDefault();
      const top = targetEl.getBoundingClientRect().top + window.scrollY - 76;
      smoothScrollTo(top);
    };

    document.addEventListener('click', handleHashClick);
    return () => {
      document.removeEventListener('click', handleHashClick);
    };
  }, []);
}
