export const APP_NAME = 'আড্ডা';
export const ROOM_ID = 'adda-main' as const;
export const ADMIN_EMAIL = 'jarifhidayah.53@gmail.com';
export const GUEST_NAME_STORAGE_KEY = 'adda_guest_display_name';
export const APP_VERSION_CODE = 11;
export const APP_VERSION_NAME = '2.0.0';

// Exact validation limits synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  COLOR_REGEX: /^#[0-9a-fA-F]{6}$/,
  AUDIO_MIME_REGEX: /^audio\/[a-zA-Z0-9.+;= -]+$/,
  MEDIA_MIME_REGEX: /^(image|video)\/[a-zA-Z0-9.+;= -]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 60,
  AVATAR_URL_MAX: 500,
  AVATAR_DATA_MAX: 28000,
  BIO_MAX: 180,
  STATUS_TEXT_MAX: 80,
  MESSAGE_TEXT_MAX: 2000,
  VOICE_MIME_MAX: 64,
  VOICE_DURATION_MAX: 120,
  VOICE_BASE64_MIN: 64,
  VOICE_BASE64_MAX: 480000,
  MEDIA_MIME_MAX: 64,
  MEDIA_FILE_NAME_MAX: 120,
  MEDIA_CHUNK_SIZE: 460000,
  MEDIA_CHUNK_MAX: 480000,
  MEDIA_MAX_CHUNKS: 6,
  MAX_VIDEO_BYTES: 2_050_000,
  MAX_MENTIONS: 10,
  REPLY_PREVIEW_MAX: 140,
  RELEASE_VERSION_NAME_MAX: 32,
  RELEASE_NOTES_MAX: 500,
  RELEASE_URL_MAX: 500,
} as const;

// Presence threshold: consider member active if isOnline=true AND heartbeat within last 2.5 minutes
export const PRESENCE_HEARTBEAT_MS = 60_000;
export const PRESENCE_ACTIVE_WINDOW_MS = 150_000;
export const INITIAL_MESSAGE_LIMIT = 80;

export const AVATAR_COLORS = [
  '#0F766E',
  '#0369A1',
  '#B45309',
  '#BE123C',
  '#4338CA',
  '#047857',
  '#9A3412',
  '#334155',
] as const;

export const QUICK_EMOJIS = [
  '😊', '😂', '❤️', '🔥', '👍', '☕', '🎉', '🙏',
  '😍', '🤝', '😅', '🥳', '✨', '👌', '😎', '🫶',
] as const;

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${toBengaliNumber(m)}:${toBengaliNumber(String(s).padStart(2, '0'))}`;
}

export function formatMessageTime(date: Date | null): string {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
}

export function formatDayLabel(date: Date): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86_400_000);
  if (diffDays === 0) return 'আজ';
  if (diffDays === 1) return 'গতকাল';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'long',
      year: now.getFullYear() === date.getFullYear() ? undefined : 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export function formatLastSeen(lastSeenMs: number | null, isOnline: boolean): string {
  if (isOnline) return 'এখন সক্রিয়';
  if (!lastSeenMs) return 'অফলাইন';
  const diffSec = Math.max(0, Math.floor((Date.now() - lastSeenMs) / 1000));
  if (diffSec < 60) return 'এইমাত্র ছিল';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${toBengaliNumber(diffMin)} মি. আগে`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${toBengaliNumber(diffHr)} ঘণ্টা আগে`;
  const diffDays = Math.floor(diffHr / 24);
  return `${toBengaliNumber(diffDays)} দিন আগে`;
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, VALIDATION.ID_MAX);
}

export function generateDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return sanitizeId(`${prefix}_${rand}`);
}

export function isAdminEmail(email?: string | null, emailVerified?: boolean | null): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}
