import React from 'react';

interface BrandMarkProps {
  className?: string;
  variant?: 'rose' | 'forest' | 'gold' | 'white';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-9 h-9', variant = 'rose' }) => {
  const strokeColor =
    variant === 'gold'
      ? '#F5B841'
      : variant === 'white'
        ? '#FFFFFF'
        : '#BE185D';
  const accentColor =
    variant === 'gold'
      ? '#FFF7FA'
      : variant === 'white'
        ? '#FBCFE8'
        : '#EC4899';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="36" height="36" rx="10" stroke={strokeColor} strokeWidth="2" />
      <path
        d="M20 30V14M20 22C20 16.5 24.5 12 30 12C30 17.5 25.5 22 20 22ZM20 25C20 19.5 15.5 15 10 15C10 20.5 14.5 25 20 25Z"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="10.5" r="2.2" fill={accentColor} />
    </svg>
  );
};

