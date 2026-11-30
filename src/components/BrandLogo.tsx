import React, { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

/**
 * Custom vector emblem for Graph Editor: an architectural 'G' graph path
 * with five high-contrast vertices and OLED gradient surface.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 32,
  className = '',
  decorative = true,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `ge-bg-${uid}`;
  const glowId = `ge-glow-${uid}`;
  const borderId = `ge-border-${uid}`;
  const pathMainId = `ge-main-${uid}`;
  const pathBarId = `ge-bar-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Graph Editor logo'}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#070c16" />
          <stop offset="100%" stopColor="#02050c" />
        </linearGradient>
        <radialGradient id={glowId} cx="0.62" cy="0.35" r="0.68">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#2563eb" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={borderId} x1="3" y1="3" x2="61" y2="61" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.72" />
          <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.62" />
        </linearGradient>
        <linearGradient id={pathMainId} x1="17" y1="45" x2="47" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="52%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <linearGradient id={pathBarId} x1="32" y1="33" x2="47" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgId})`} />
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${glowId})`} />
      <rect x="2" y="2" width="60" height="60" rx="15" stroke={`url(#${borderId})`} strokeWidth="1.6" />

      <g fill="#64748b" opacity="0.32">
        <circle cx="15" cy="14" r="0.85" />
        <circle cx="32" cy="14" r="0.85" />
        <circle cx="49" cy="14" r="0.85" />
        <circle cx="15" cy="32" r="0.85" />
        <circle cx="49" cy="32" r="0.85" />
        <circle cx="15" cy="50" r="0.85" />
        <circle cx="32" cy="50" r="0.85" />
        <circle cx="49" cy="50" r="0.85" />
      </g>

      <path d="M 20 19 L 33 33 M 20 45 L 33 33" stroke="#475569" strokeWidth="2.3" strokeLinecap="round" opacity="0.72" />

      <path
        d="M 45 19 L 20 19 L 18 32 L 20 45 L 41 45 Q 46 45 46 40 L 46 33 L 33 33"
        stroke={`url(#${pathMainId})`}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <line x1="33" y1="33" x2="46" y2="33" stroke={`url(#${pathBarId})`} strokeWidth="4" strokeLinecap="round" />

      <circle cx="45" cy="19" r="5.3" fill="#051612" stroke="#34d399" strokeWidth="2.6" />
      <circle cx="45" cy="19" r="2.1" fill="#ecfdf5" />

      <circle cx="20" cy="19" r="4.9" fill="#071426" stroke="#38bdf8" strokeWidth="2.5" />
      <circle cx="20" cy="19" r="1.9" fill="#e0f2fe" />

      <circle cx="20" cy="45" r="4.9" fill="#09132b" stroke="#3b82f6" strokeWidth="2.5" />
      <circle cx="20" cy="45" r="1.9" fill="#eff6ff" />

      <circle cx="33" cy="33" r="4.6" fill="#061726" stroke="#38bdf8" strokeWidth="2.5" />
      <circle cx="33" cy="33" r="1.8" fill="#ffffff" />

      <circle cx="46" cy="33" r="3.9" fill="#06181a" stroke="#10b981" strokeWidth="2.3" />
      <circle cx="46" cy="33" r="1.4" fill="#d1fae5" />
    </svg>
  );
};
