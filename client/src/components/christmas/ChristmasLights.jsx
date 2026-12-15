import React from 'react';

const BULBS = [
  { x: 40, y: 18, color: '#FFC857', delay: '0s' },
  { x: 120, y: 24, color: '#E50925', delay: '0.4s' },
  { x: 200, y: 19, color: '#9CEBFF', delay: '0.9s' },
  { x: 280, y: 25, color: '#FFC857', delay: '0.2s' },
  { x: 360, y: 18, color: '#34D399', delay: '1.1s' },
  { x: 440, y: 24, color: '#E50925', delay: '0.6s' },
  { x: 520, y: 19, color: '#FFC857', delay: '1.4s' },
  { x: 600, y: 25, color: '#9CEBFF', delay: '0.3s' },
  { x: 680, y: 18, color: '#E50925', delay: '0.8s' },
  { x: 760, y: 24, color: '#FFC857', delay: '1.2s' },
  { x: 840, y: 19, color: '#34D399', delay: '0.5s' },
  { x: 920, y: 25, color: '#9CEBFF', delay: '1.0s' },
  { x: 1000, y: 18, color: '#E50925', delay: '0.1s' },
  { x: 1080, y: 24, color: '#FFC857', delay: '0.7s' },
  { x: 1160, y: 19, color: '#9CEBFF', delay: '1.3s' }
];

export const ChristmasLights = ({ className = '' }) => {
  return (
    <div className={`pointer-events-none w-full overflow-hidden select-none ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 1200 38"
        preserveAspectRatio="none"
        className="w-full h-7 sm:h-9 block"
      >
        <path
          d="M0,4 Q80,28 160,12 T320,16 T480,12 T640,16 T800,12 T960,16 T1120,12 T1200,8"
          fill="none"
          stroke="rgba(156, 235, 255, 0.25)"
          strokeWidth="1.5"
        />
        {BULBS.map((b, idx) => (
          <g key={idx} style={{ animation: `twinkle 2.4s ease-in-out ${b.delay} infinite alternate`, transformOrigin: `${b.x}px ${b.y}px` }}>
            <circle cx={b.x} cy={b.y} r="10" fill={b.color} opacity="0.22" />
            <rect x={b.x - 2} y={b.y - 8} width="4" height="4" rx="1" fill="#1F3A68" />
            <ellipse cx={b.x} cy={b.y} rx="3.8" ry="5.5" fill={b.color} />
            <circle cx={b.x - 1} cy={b.y - 1.5} r="1.2" fill="#FFFFFF" opacity="0.85" />
          </g>
        ))}
      </svg>
    </div>
  );
};
