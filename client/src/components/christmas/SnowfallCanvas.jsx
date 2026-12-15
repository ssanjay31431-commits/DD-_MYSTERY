import React, { useEffect, useRef } from 'react';

/**
 * GPU-lightweight snowfall canvas layer.
 * Respects prefers-reduced-motion and pauses when tab is backgrounded.
 */
export const SnowfallCanvas = ({ density = 78, className = '' }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return undefined;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return undefined;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let paused = document.hidden;

    const isMobile = window.innerWidth < 768;
    const count = isMobile ? Math.round(density * 0.6) : density;

    const flakes = [];
    const createFlake = (randomY = true) => {
      const layer = Math.random(); // 0 = far, 1 = close
      return {
        x: Math.random() * (width || window.innerWidth),
        y: randomY ? Math.random() * (height || window.innerHeight) : -12,
        r: 1.1 + layer * 3.1,
        vy: 0.45 + layer * 1.35,
        vx: (Math.random() - 0.5) * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.016,
        alpha: 0.28 + layer * 0.62,
        iceTint: Math.random() > 0.72
      };
    };

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = w;
      height = h;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (flakes.length === 0) {
        for (let i = 0; i < count; i += 1) {
          flakes.push(createFlake(true));
        }
      }
    };

    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener('resize', resize, { passive: true });

    const onVisibility = () => {
      paused = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    let lastTime = performance.now();

    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick);
      if (paused) {
        lastTime = now;
        return;
      }

      const dt = Math.min(2.2, (now - lastTime) / 16.67);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.swayPhase += f.swaySpeed * dt;
        f.x += (f.vx + Math.sin(f.swayPhase) * 0.35) * dt;
        f.y += f.vy * dt;

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        else if (f.x < -10) f.x = width + 10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.iceTint
          ? `rgba(156, 235, 255, ${f.alpha})`
          : `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (ro) ro.disconnect();
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block w-full h-full ${className}`}
    />
  );
};
