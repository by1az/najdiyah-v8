import React from 'react';

interface BadgeProps {
  variant?: 'severity' | 'status' | 'quality' | 'category';
  value: string;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'status', value, className = '' }) => {
  let styleClasses = 'bg-gray-100 text-gray-800 border-gray-200';

  if (variant === 'severity') {
    if (value.includes('Critical') || value.includes('Urgent')) {
      styleClasses = 'bg-red-50 text-red-700 border-red-300 font-bold';
    } else if (value === 'High') {
      styleClasses = 'bg-orange-50 text-orange-700 border-orange-300 font-semibold';
    } else if (value === 'Moderate') {
      styleClasses = 'bg-amber-50 text-amber-700 border-amber-300';
    } else {
      styleClasses = 'bg-emerald-50 text-emerald-700 border-emerald-300';
    }
  } else if (variant === 'status') {
    if (value === 'Approved' || value === 'Completed') {
      styleClasses = 'bg-emerald-50 text-emerald-800 border-emerald-300 font-medium';
    } else if (value === 'Specialist Review') {
      styleClasses = 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
    } else if (value === 'Rejected' || value === 'Requires Additional Inspection') {
      styleClasses = 'bg-rose-50 text-rose-800 border-rose-300';
    } else {
      styleClasses = 'bg-blue-50 text-blue-800 border-blue-200';
    }
  } else if (variant === 'quality') {
    if (value === 'Excellent') {
      styleClasses = 'bg-emerald-100 text-emerald-900 border-emerald-300';
    } else if (value === 'Acceptable') {
      styleClasses = 'bg-teal-100 text-teal-900 border-teal-300';
    } else {
      styleClasses = 'bg-rose-100 text-rose-900 border-rose-300';
    }
  } else if (variant === 'category') {
    const catMap: Record<string, string> = {
      'Cracks': 'bg-red-100 text-red-800 border-red-300',
      'Surface Coating Deterioration': 'bg-orange-100 text-orange-800 border-orange-300',
      'Visible Moisture Indicator': 'bg-blue-100 text-blue-800 border-blue-300',
      'Erosion': 'bg-purple-100 text-purple-800 border-purple-300',
      'Loss of Earthen Material': 'bg-purple-100 text-purple-900 border-purple-400',
      'Sound Heritage Surface': 'bg-emerald-100 text-emerald-800 border-emerald-300',
      'Reviewed and Resolved': 'bg-emerald-100 text-emerald-800 border-emerald-300',
    };
    styleClasses = catMap[value] || 'bg-gray-100 text-gray-800 border-gray-300';
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] border leading-none ${styleClasses} ${className}`}
    >
      {value}
    </span>
  );
};

