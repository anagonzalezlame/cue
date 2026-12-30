import { useState } from 'react';

interface ShowPosterProps {
  src: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-10 h-[60px] text-xs',
  md: 'w-12 h-[72px] text-sm',
  lg: 'w-16 h-24 text-base',
};

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function ShowPoster({ src, name, size = 'md' }: ShowPosterProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-md border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#1C1C1C] text-[#666666] dark:text-[#999999] font-semibold tracking-tight flex items-center justify-center select-none`}
        aria-hidden="true"
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden rounded-md border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#1C1C1C]`}
    >
      <img
        src={src}
        alt={`${name} poster`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
