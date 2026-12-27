import React, { useState } from 'react';
import { pickAvatarColor } from '../lib/constants';

interface AvatarProps {
  name: string;
  avatarData?: string;
  avatarUrl?: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnlineStatus?: boolean;
  isOnline?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-11 w-11 text-base',
  xl: 'h-20 w-20 text-2xl',
};

const DOT_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-2 w-2 border',
  sm: 'h-2.5 w-2.5 border-[1.5px]',
  md: 'h-2.5 w-2.5 border-2',
  lg: 'h-3 w-3 border-2',
  xl: 'h-4 w-4 border-2',
};

function getInitials(name: string): string {
  const trimmed = (name || 'আ').trim();
  if (!trimmed) return 'আ';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
  }
  return Array.from(trimmed).slice(0, 1).join('').toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  avatarData,
  avatarUrl,
  color,
  size = 'md',
  showOnlineStatus = false,
  isOnline = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = !imgFailed ? avatarData || avatarUrl || '' : '';
  const bgColor = color || pickAvatarColor(name || 'adda');

  return (
    <div className="relative inline-flex shrink-0">
      {src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover bg-[#E5E8E4] dark:bg-white/10`}
        />
      ) : (
        <div
          aria-label={name}
          style={{ backgroundColor: bgColor }}
          className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-full font-semibold text-white select-none`}
        >
          {getInitials(name)}
        </div>
      )}
      {showOnlineStatus && (
        <span
          title={isOnline ? 'অনলাইন' : 'অফলাইন'}
          aria-label={isOnline ? 'অনলাইন' : 'অফলাইন'}
          className={`absolute -right-0.5 -bottom-0.5 rounded-full border-white dark:border-[#161F1D] ${DOT_CLASSES[size]} ${
            isOnline ? 'bg-[#16A34A]' : 'bg-[#94A3B8]'
          }`}
        />
      )}
    </div>
  );
};
