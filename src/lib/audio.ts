import { VALIDATION } from './constants';

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    } catch {
      // ignore unsupported check errors
    }
  }
  return 'audio/webm';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('অডিও ডেটা কনভার্ট করা যায়নি।'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('অডিও ফাইল পড়া যায়নি।'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlobUrl(base64: string, mimeType: string): string {
  const cleanMime = mimeType.split(';')[0].trim() || 'audio/webm';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: cleanMime });
  return URL.createObjectURL(blob);
}

/**
 * Resizes an uploaded avatar image to a compact square JPEG data URL
 * so it stays well within Firestore's 28KB member avatar budget.
 */
export function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('অনুগ্রহ করে একটি ছবি ফাইল নির্বাচন করুন।'));
      return;
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('ছবি প্রসেস করা যায়নি।'));
        return;
      }
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      for (const quality of [0.76, 0.62, 0.48, 0.35]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length <= VALIDATION.AVATAR_DATA_MAX) {
          resolve(dataUrl);
          return;
        }
      }
      reject(new Error('ছবিটি অনেক বড়। অনুগ্রহ করে ছোট একটি ছবি বেছে নিন।'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ছবিটি লোড করা যায়নি।'));
    };
    img.src = objectUrl;
  });
}

/**
 * Generates deterministic pseudo-waveform bar heights from a message ID
 * so every voice note looks organic and distinct without storing extra metadata.
 */
export function getWaveformBars(seed: string, count = 26): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    h ^= i * 1103515245 + 12345;
    h = Math.imul(h, 16777619);
    const norm = ((h >>> 0) % 1000) / 1000;
    const envelope = Math.sin(((i + 0.5) / count) * Math.PI);
    bars.push(Math.max(0.22, Math.min(1, 0.25 + norm * 0.65 * (0.55 + envelope * 0.6))));
  }
  return bars;
}
