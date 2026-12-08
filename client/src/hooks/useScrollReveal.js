import { useEffect, useLayoutEffect } from 'react';

const canUseDOM = typeof window !== 'undefined';
const useIsoLayoutEffect = canUseDOM ? useLayoutEffect : useEffect;

const prefersReducedMotion = () =>
  canUseDOM && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Reveals every element marked with `data-reveal` as it scrolls into view
 * (short fade and rise). Mount once per layout; it also picks up elements
 * rendered later, such as products that finish loading.
 * Stagger by setting style={{ '--reveal-delay': '120ms' }} on the element.
 */
export function useScrollReveal() {
  useIsoLayoutEffect(() => {
    if (!canUseDOM || typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) return undefined;

    const root = document.documentElement;
    const observed = new WeakSet();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );

    const scan = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        io.observe(el);
      });
    };

    scan();
    root.classList.add('reveal-ready');

    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove('reveal-ready');
    };
  }, []);
}
