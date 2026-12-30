import React, { useState } from 'react';

export function NovaNestLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nn-left" x1="4" y1="6" x2="18" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6E5CF6" />
          <stop offset="100%" stopColor="#4340D9" />
        </linearGradient>
        <linearGradient id="nn-right" x1="32" y1="6" x2="18" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A292FE" />
          <stop offset="100%" stopColor="#5D55EC" />
        </linearGradient>
        <linearGradient id="nn-mid" x1="18" y1="5" x2="18" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D3CCFF" />
          <stop offset="100%" stopColor="#7C70F6" />
        </linearGradient>
      </defs>
      <path d="M5.5 11.2L18 18.4V31.8L5.5 24.6V11.2Z" fill="url(#nn-left)" />
      <path d="M30.5 11.2L18 18.4V31.8L30.5 24.6V11.2Z" fill="url(#nn-right)" />
      <path d="M5.5 11.2L18 4L30.5 11.2L18 18.4L5.5 11.2Z" fill="url(#nn-mid)" />
      <path
        d="M12.2 11.2L18 15L23.8 11.2V18L18 22.8L12.2 18V11.2Z"
        fill="#FFFFFF"
        fillOpacity="0.94"
      />
    </svg>
  );
}

export function FileTypeIcon({ type }: { type: 'pdf' | 'doc' | 'drive' }) {
  if (type === 'pdf') {
    return (
      <div className="w-9 h-9 rounded-xl bg-[#FDF2F0] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 28 32" className="w-[22px] h-[25px]" fill="none" aria-hidden="true">
          <path d="M4 2a2 2 0 0 1 2-2h12l8 8v22a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V2Z" fill="#DF4B3F" />
          <path d="M18 0l8 8h-6a2 2 0 0 1-2-2V0Z" fill="#F2968E" />
          <text
            x="14"
            y="22.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.4"
            fontWeight="700"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            PDF
          </text>
        </svg>
      </div>
    );
  }
  if (type === 'doc') {
    return (
      <div className="w-9 h-9 rounded-xl bg-[#EEF4FE] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 28 32" className="w-[22px] h-[25px]" fill="none" aria-hidden="true">
          <path d="M4 2a2 2 0 0 1 2-2h12l8 8v22a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V2Z" fill="#4385ED" />
          <path d="M18 0l8 8h-6a2 2 0 0 1-2-2V0Z" fill="#9BC0F9" />
          <rect x="8.5" y="14" width="11" height="2" rx="1" fill="#FFFFFF" />
          <rect x="8.5" y="18.5" width="11" height="2" rx="1" fill="#FFFFFF" />
          <rect x="8.5" y="23" width="7" height="2" rx="1" fill="#FFFFFF" />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-9 h-9 rounded-xl bg-[#F2F6F3] flex items-center justify-center shrink-0">
      <svg viewBox="0 0 32 28" className="w-[22px] h-[20px]" fill="none" aria-hidden="true">
        <path d="M11 2h10l10 17-5 7H16l10-17H11Z" fill="#FBC02D" />
        <path d="M11 2L1 19l5 7 10-17-5-7Z" fill="#34A853" />
        <path d="M6 26h20l5-7H11l-5 7Z" fill="#4285F4" />
      </svg>
    </div>
  );
}

export function RunningShoeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.5 16.5H20.5C21.1 16.5 21.5 16 21.4 15.4C21.1 13.7 19.7 12.8 18 12.4L14.8 11.6L11.6 7.5C11.1 6.9 10.2 6.8 9.6 7.3L8.2 8.5C7.7 8.9 7 9.1 6.3 9L4.7 8.7C4 8.6 3.4 9.1 3.3 9.8L2.6 15.4C2.5 16 2.9 16.5 3.5 16.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M2.8 14H20.9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M12.2 10.4L14 9.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M13.8 12L15.6 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const AVATAR_IMAGES: Record<string, { src: string; alt: string; initials: string; bg: string }> = {
  emily: {
    src: '/src/assets/images/avatar_emily_carter_1798082518095.jpg',
    alt: 'Emily Carter',
    initials: 'EC',
    bg: '#ECEAFD',
  },
  maya: {
    src: '/src/assets/images/avatar_collab_maya_1798082518164.jpg',
    alt: 'Maya Lin',
    initials: 'ML',
    bg: '#FCEEE8',
  },
  daniel: {
    src: '/src/assets/images/avatar_collab_daniel_1798082519396.jpg',
    alt: 'Daniel Kim',
    initials: 'DK',
    bg: '#E5F1FD',
  },
  sophia: {
    src: '/src/assets/images/avatar_collab_maya_1798082518164.jpg',
    alt: 'Sophia Reed',
    initials: 'SR',
    bg: '#E3F6F2',
  },
};

export function PersonAvatar({
  id = 'emily',
  size = 36,
  className = '',
}: {
  id?: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const person = AVATAR_IMAGES[id] || AVATAR_IMAGES.emily;

  return (
    <div
      style={{ width: size, height: size, backgroundColor: person.bg }}
      className={`rounded-full overflow-hidden shrink-0 flex items-center justify-center ring-2 ring-white ${className}`}
    >
      {failed ? (
        <span
          className="font-semibold text-[#3C3F5A] select-none"
          style={{ fontSize: Math.max(9, Math.round(size * 0.36)) }}
        >
          {person.initials}
        </span>
      ) : (
        <img
          src={person.src}
          alt={person.alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      )}
    </div>
  );
}

export function SunGreetingIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="8.8" fill="#FFC53D" />
      <g stroke="#FFC53D" strokeWidth="2.9" strokeLinecap="round">
        <line x1="20" y1="4.2" x2="20" y2="7.8" />
        <line x1="20" y1="32.2" x2="20" y2="35.8" />
        <line x1="4.2" y1="20" x2="7.8" y2="20" />
        <line x1="32.2" y1="20" x2="35.8" y2="20" />
        <line x1="8.8" y1="8.8" x2="11.3" y2="11.3" />
        <line x1="28.7" y1="28.7" x2="31.2" y2="31.2" />
        <line x1="31.2" y1="8.8" x2="28.7" y2="11.3" />
        <line x1="11.3" y1="28.7" x2="8.8" y2="31.2" />
      </g>
    </svg>
  );
}
