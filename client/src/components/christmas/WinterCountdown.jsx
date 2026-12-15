import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';

function getEventTargetTimestamp() {
  const now = new Date();
  const year = now.getFullYear();

  // Primary Christmas Event end: Dec 26 00:00 IST (Christmas Day Finale)
  const christmasEnd = new Date(`${year}-12-26T00:00:00+05:30`).getTime();
  if (now.getTime() < christmasEnd) return christmasEnd;

  // Extended Winter Holiday Event end: Jan 1 00:00 IST
  const winterEnd = new Date(`${year + 1}-01-01T00:00:00+05:30`).getTime();
  if (now.getTime() < winterEnd) return winterEnd;

  // Next season fallback
  return new Date(`${year + 1}-12-26T00:00:00+05:30`).getTime();
}

function computeTimeLeft(targetMs) {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { days, hours, mins, secs };
}

const pad = (n) => String(n).padStart(2, '0');

export const WinterCountdown = () => {
  const [targetMs, setTargetMs] = useState(() => getEventTargetTimestamp());
  const [timeLeft, setTimeLeft] = useState(() => computeTimeLeft(targetMs));

  useEffect(() => {
    const id = window.setInterval(() => {
      const nextTarget = getEventTargetTimestamp();
      if (nextTarget !== targetMs) {
        setTargetMs(nextTarget);
      }
      setTimeLeft(computeTimeLeft(nextTarget));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  const units = [
    { label: 'Days', value: pad(timeLeft.days) },
    { label: 'Hours', value: pad(timeLeft.hours) },
    { label: 'Mins', value: pad(timeLeft.mins) },
    { label: 'Secs', value: pad(timeLeft.secs) },
  ];

  return (
    <div
      className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-[#07152F]/80 backdrop-blur-md border border-[#9CEBFF]/25 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.8)]"
      role="timer"
      aria-label="Winter Christmas Event countdown"
    >
      <div className="flex items-center gap-2 pr-1 sm:pr-2 border-r border-white/15">
        <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FFC857] to-[#E59B1B] text-[#07152F] flex items-center justify-center shrink-0 shadow-md">
          <Calendar className="w-4 h-4" strokeWidth={2.25} />
        </span>
        <span className="text-xs sm:text-sm font-bold text-[#EAF8FF] whitespace-nowrap">
          Event Ends In:
        </span>
      </div>

      <div className="flex items-center divide-x divide-white/15">
        {units.map((unit) => (
          <div key={unit.label} className="px-2.5 sm:px-3.5 text-center first:pl-1 last:pr-1">
            <span className="block font-display text-lg sm:text-2xl font-extrabold text-white tabular-nums leading-none tracking-tight">
              {unit.value}
            </span>
            <span className="block text-[10px] sm:text-[11px] font-semibold text-[#9CEBFF]/80 mt-1 uppercase tracking-wider">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
