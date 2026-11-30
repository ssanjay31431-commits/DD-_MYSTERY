import React from 'react';

export const CardSkeleton = () => (
  <div className="surface rounded-2xl overflow-hidden flex flex-col w-full" aria-hidden="true">
    <div className="skeleton aspect-square" />
    <div className="p-5 space-y-3">
      <div className="skeleton h-3 w-1/3 rounded" />
      <div className="skeleton h-5 w-3/4 rounded" />
      <div className="skeleton h-4 w-full rounded" />
      <div className="skeleton h-6 w-1/4 rounded mt-4" />
      <div className="skeleton h-11 w-full rounded-xl" />
    </div>
  </div>
);

export const TableSkeleton = () => (
  <div className="w-full flex flex-col gap-3 p-4">
    {[1, 2, 3, 4, 5].map((i) => (
      <div key={i} className="h-12 skeleton rounded-xl w-full"></div>
    ))}
  </div>
);
