import React from 'react';
import { PackageOpen } from 'lucide-react';
import { Link } from 'react-router-dom';

export const EmptyState = ({ title = 'Nothing found', description = 'No items available at the moment.', icon: Icon = PackageOpen, actionText, actionLink }) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-2xl border border-neutral-200 max-w-md mx-auto my-8 shadow-[var(--shadow-sm)]">
      <div className="w-16 h-16 rounded-full bg-[#F5F6F8] border border-neutral-200 flex items-center justify-center text-[#6D7AB2] mb-4">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-xl font-semibold text-[#111111] mb-2">{title}</h3>
      <p className="text-neutral-500 text-sm mb-6">{description}</p>
      {actionText && actionLink && (
        <Link to={actionLink} className="btn btn-primary px-6 py-2.5 text-sm">
          {actionText}
        </Link>
      )}
    </div>
  );
};
