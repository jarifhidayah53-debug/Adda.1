import { VALIDATION } from './constants';
import { blobToBase64 } from './audio';
import type { PreparedMedia } from './types';

function splitBase64IntoChunks(base64: string, chunkSize = VALIDATION.MEDIA_CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += chunkSize) {
    chunks.push(base64.slice(i, i + chunkSize));
  }
  return chunks;
}

function cleanFileName(name: string): string {
  return (name || 'media').trim().slice(0, VALIDATION.MEDIA_FILE_NAME_MAX);
}

/**
 * Compresses any gallery image to a crisp JPEG suitable for fast Firestore delivery
 * (targets <= 380KB base64 so it usually fits in 1 single chunk).
 */
export async function prepareChatImage(file: File): Promise<PreparedMedia> {
  if (!file.type.startsWith('image/')) {
    throw new Error('অনুগ্রহ করে একটি সঠিক ছবি ফাইল বেছে নিন।');
  }

  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ছবিটি পড়া যায়নি। অন্য একটি ছবি চেষ্টা করুন।'));
    };
    el.src = objectUrl;
  });

  try {
    const maxDimOptions = [1280, 960, 720];
    const qualityOptions = [0.82, 0.7, 0.58, 0.45];

    for (const maxDim of maxDimOptions) {
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('ছবি প্রসেস করা যায়নি।');
      ctx.drawImage(img, 0, 0, width, height);

      for (const quality of qualityOptions) {
        const blob = await new Promise<Blob | null>((res) =>
          canvas.toBlob((b) => res(b), 'image/jpeg', quality),
        );
        if (!blob) continue;
        const base64 = await blobToBase64(blob);
        const chunks = splitBase64IntoChunks(base64);
        if (chunks.length <= 2) {
          return {
            mediaType: 'image',
            mimeType: 'image/jpeg',
            fileName: cleanFileName(file.name.replace(/\.[^.]+$/, '') + '.jpg'),
            sizeBytes: blob.size,
            chunks,
            previewUrl: URL.createObjectURL(blob),
          };
        }
      }
    }

    throw new Error('ছবিটি অনেক বড়। অনুগ্রহ করে ছোট একটি ছবি নির্বাচন করুন।');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Validates and splits a gallery video into safe Firestore base64 chunks
 * (supports up to ~2 MB video clips cleanly without external Storage IAM).
 */
export async function prepareChatVideo(file: File): Promise<PreparedMedia> {
  if (!file.type.startsWith('video/')) {
    throw new Error('অনুগ্রহ করে একটি সঠিক ভিডিও ফাইল বেছে নিন।');
  }

  if (file.size === 0) {
    throw new Error('ভিডিও ফাইলটি খালি।');
  }

  if (file.size > VALIDATION.MAX_VIDEO_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `ভিডিওটি ${mb} MB — অনুগ্রহ করে সর্বোচ্চ ২ MB (ছোট ক্লিপ) ভিডিও পাঠান।`,
    );
  }

  const base64 = await blobToBase64(file);
  const chunks = splitBase64IntoChunks(base64);
  if (chunks.length > VALIDATION.MEDIA_MAX_CHUNKS) {
    throw new Error('ভিডিওটি অনেক বড়। অনুগ্রহ করে ছোট একটি ভিডিও বেছে নিন।');
  }

  const cleanMime = (file.type || 'video/mp4').split(';')[0].trim();
  const safeMime = VALIDATION.MEDIA_MIME_REGEX.test(cleanMime) ? cleanMime : 'video/mp4';

  return {
    mediaType: 'video',
    mimeType: safeMime.slice(0, VALIDATION.MEDIA_MIME_MAX),
    fileName: cleanFileName(file.name),
    sizeBytes: file.size,
    chunks,
    previewUrl: URL.createObjectURL(file),
  };
}

/**
 * Extracts mentioned member UIDs referenced via @DisplayName in message text.
 */
export function extractMentionedUids(
  text: string,
  members: Array<{ uid: string; displayName: string }>,
): string[] {
  if (!text.includes('@')) return [];
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const m of members) {
    const name = m.displayName.trim();
    if (!name) continue;
    if (lower.includes(`@${name.toLowerCase()}`)) {
      found.push(m.uid);
      if (found.length >= VALIDATION.MAX_MENTIONS) break;
    }
  }
  return Array.from(new Set(found));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
