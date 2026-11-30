import React, { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

/**
 * Bespoke precision geometric mark for CP Graph:
 * An anodized dark-obsidian squircle housing an uninterrupted brushed-platinum
 * G compass arc, an electric cobalt crossbar, and a connected two-node directed edge.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 32,
  className = '',
  decorative = true,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const surfaceId = `ge-surf-${uid}`;
  const ambientId = `ge-amb-${uid}`;
  const rimId = `ge-rim-${uid}`;
  const arcId = `ge-arc-${uid}`;
  const cobaltId = `ge-cob-${uid}`;
  const nodeBlueId = `ge-nb-${uid}`;
  const nodePlatId = `ge-np-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={`shrink-0 ${className}`.trim()}
      style={{ forcedColorAdjust: 'none' }}
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': 'CP Graph logo' })}
    >
      <defs>
        <linearGradient id={surfaceId} x1="8" y1="2" x2="56" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#181d27" />
          <stop offset="48%" stopColor="#0b0e14" />
          <stop offset="100%" stopColor="#030407" />
        </linearGradient>

        <radialGradient id={ambientId} cx="0.22" cy="0.16" r="0.72">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={rimId} x1="8" y1="2" x2="56" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="38%" stopColor="#ffffff" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.02" />
        </linearGradient>

        <linearGradient id={arcId} x1="14" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>

        <linearGradient id={cobaltId} x1="38" y1="29" x2="51" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>

        <linearGradient id={nodeBlueId} x1="42" y1="14" x2="51" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93c5fd" />
          <stop offset="52%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>

        <linearGradient id={nodePlatId} x1="27" y1="27" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${surfaceId})`} />
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${ambientId})`} />
      <rect x="2" y="2" width="60" height="60" rx="15" stroke={`url(#${rimId})`} strokeWidth="1.25" />

      <path
        d="M 36.6 16.1 A 16.5 16.5 0 1 0 46.3 40.3"
        stroke={`url(#${arcId})`}
        strokeWidth="5.5"
        strokeLinecap="round"
      />

      <line
        x1="36.8"
        y1="27.0"
        x2="40.9"
        y2="23.5"
        stroke="#94a3b8"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.82"
      />

      <rect x="38.0" y="29.2" width="13.1" height="5.2" rx="2.6" fill={`url(#${cobaltId})`} />

      <circle cx="46.5" cy="18.7" r="4.4" fill={`url(#${nodeBlueId})`} />
      <circle cx="31.2" cy="31.8" r="4.4" fill={`url(#${nodePlatId})`} />
    </svg>
  );
};
