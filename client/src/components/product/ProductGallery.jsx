import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { OptimizedImage } from '../common/OptimizedImage';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Swipeable product photo viewer: scroll or swipe through the photos (front,
 * back, side...), use the arrows, dots or thumbnails. `resetKey` jumps back to
 * the first photo, e.g. when the customer picks another colour.
 * `children` are overlays on the main image (badges, wishlist button).
 */
export const ProductGallery = ({ images, alt, resetKey, contain = false, children }) => {
  const trackRef = useRef(null);
  const frame = useRef(0);
  const [index, setIndex] = useState(0);
  const count = images.length;

  const goTo = useCallback((target, smooth = true) => {
    const track = trackRef.current;
    if (!track || count === 0) return;
    const next = Math.max(0, Math.min(count - 1, target));
    track.scrollTo({ left: next * track.clientWidth, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
    setIndex(next);
  }, [count]);

  // New colour (or new product): start from its first photo.
  useEffect(() => {
    goTo(0, false);
  }, [resetKey, goTo]);

  const handleScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track || !track.clientWidth) return;
      setIndex(Math.round(track.scrollLeft / track.clientWidth));
    });
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const handleKey = (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); goTo(index + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(index - 1); }
  };

  return (
    <div className="space-y-3">
      <div className={`relative rounded-3xl overflow-hidden ${contain ? 'bg-[#FFF7FA]' : 'bg-[#F5F6F8]'} aspect-square border border-neutral-200 shadow-[var(--shadow-md)]`}>
        <div
          ref={trackRef}
          onScroll={handleScroll}
          onKeyDown={handleKey}
          tabIndex={count > 1 ? 0 : -1}
          role="region"
          aria-roledescription="carousel"
          aria-label={`${alt} photos`}
          className="flex h-full w-full overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFF] focus-visible:ring-inset"
        >
          {images.map((src, i) => (
            <div
              key={`${resetKey || 'p'}-${src}`}
              className="h-full w-full shrink-0 snap-center"
              role="group"
              aria-roledescription="slide"
              aria-label={`Photo ${i + 1} of ${count}`}
            >
              <OptimizedImage
                src={src}
                alt={count > 1 ? `${alt} – photo ${i + 1}` : alt}
                sizes="(max-width: 768px) 100vw, 50vw"
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchpriority={i === 0 ? 'high' : undefined}
                className={`w-full h-full ${contain ? 'object-contain p-2' : 'object-cover'} ${i === 0 ? 'img-fade-in' : ''}`}
              />
            </div>
          ))}
        </div>

        {children}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 backdrop-blur-md border border-neutral-200 text-[#111111] items-center justify-center hover:bg-white disabled:opacity-0 transition-opacity shadow-md"
              aria-label="Previous photo"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === count - 1}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 backdrop-blur-md border border-neutral-200 text-[#111111] items-center justify-center hover:bg-white disabled:opacity-0 transition-opacity shadow-md"
              aria-label="Next photo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/50 backdrop-blur-md">
              {images.map((src, i) => (
                <button
                  key={`dot-${src}`}
                  type="button"
                  onClick={() => goTo(i)}
                  className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/70'}`}
                  aria-label={`Show photo ${i + 1}`}
                  aria-current={i === index ? 'true' : undefined}
                />
              ))}
            </div>
            <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-full bg-black/55 text-[10px] font-bold text-white">
              {index + 1}/{count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Photo thumbnails">
          {images.map((src, i) => (
            <button
              key={`thumb-${src}`}
              type="button"
              onClick={() => goTo(i)}
              className={`shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 transition-all ${
                i === index ? 'border-[#111111] ring-2 ring-black/15' : 'border-neutral-200 opacity-75 hover:opacity-100'
              }`}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
            >
              <OptimizedImage src={src} alt="" sizes="80px" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
