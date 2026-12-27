import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Download, Loader2, Maximize2, X, Film, ImageOff } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { base64ToBlobUrl } from '../lib/audio';
import type { MediaChunk } from '../lib/types';

interface MediaMessageViewProps {
  messageId: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  chunkCount: number;
  fileName?: string;
  isOwn: boolean;
  mediaUrlCache: React.MutableRefObject<Map<string, string>>;
}

export const MediaMessageView: React.FC<MediaMessageViewProps> = ({
  messageId,
  mediaType,
  mimeType,
  chunkCount,
  fileName,
  isOwn,
  mediaUrlCache,
}) => {
  const [url, setUrl] = useState<string | null>(() => mediaUrlCache.current.get(messageId) ?? null);
  const [loading, setLoading] = useState<boolean>(() => !mediaUrlCache.current.has(messageId));
  const [error, setError] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = mediaUrlCache.current.get(messageId);
    if (cached) {
      setUrl(cached);
      setLoading(false);
      return;
    }

    const loadMedia = async () => {
      setLoading(true);
      setError(null);
      const count = Math.max(1, Math.min(6, Math.round(chunkCount || 1)));
      const clipPath = `mediaClips/${messageId}/chunks`;
      try {
        const snaps = await Promise.all(
          Array.from({ length: count }, (_, idx) =>
            getDoc(doc(db, 'mediaClips', messageId, 'chunks', `chunk_${idx}`)),
          ),
        );
        const parts: string[] = [];
        for (let i = 0; i < snaps.length; i++) {
          const snap = snaps[i];
          if (!snap.exists()) {
            throw new Error('ফাইলটির কিছু অংশ পাওয়া যায়নি।');
          }
          parts.push((snap.data() as MediaChunk).data);
        }
        const combinedBase64 = parts.join('');
        const blobUrl = base64ToBlobUrl(combinedBase64, mimeType || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'));
        mediaUrlCache.current.set(messageId, blobUrl);
        if (active) {
          setUrl(blobUrl);
        }
      } catch (err) {
        if (active) {
          setError('মিডিয়া লোড করা যায়নি।');
        }
        try {
          handleFirestoreError(err, OperationType.GET, clipPath);
        } catch {
          // error already logged by handleFirestoreError; keep chat readable
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadMedia();
    return () => {
      active = false;
    };
  }, [messageId, mediaType, mimeType, chunkCount, mediaUrlCache]);

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || (mediaType === 'video' ? 'adda-video.mp4' : 'adda-photo.jpg');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (loading) {
    return (
      <div
        className={`flex h-44 w-[240px] flex-col items-center justify-center gap-2 rounded-xl sm:w-[290px] ${
          isOwn ? 'bg-white/15 text-white' : 'bg-[#F1F4F2] text-[#5C6B66] dark:bg-white/8 dark:text-slate-300'
        }`}
      >
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-xs">
          {mediaType === 'video' ? 'ভিডিও লোড হচ্ছে...' : 'ছবি লোড হচ্ছে...'}
        </span>
      </div>
    );
  }

  if (error || !url) {
    return (
      <div
        className={`flex h-28 w-[220px] flex-col items-center justify-center gap-1.5 rounded-xl text-xs sm:w-[260px] ${
          isOwn ? 'bg-white/15 text-teal-50' : 'bg-[#F1F4F2] text-[#5C6B66] dark:bg-white/8 dark:text-slate-300'
        }`}
      >
        {mediaType === 'video' ? <Film className="h-5 w-5" /> : <ImageOff className="h-5 w-5" />}
        <span>{error || 'মিডিয়া পাওয়া যায়নি।'}</span>
      </div>
    );
  }

  return (
    <>
      {mediaType === 'image' ? (
        <div className="group/media relative overflow-hidden rounded-xl bg-black/10">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="ছবি বড় করে দেখুন"
            className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <img
              src={url}
              alt={fileName || 'পাঠানো ছবি'}
              className="max-h-[300px] w-full max-w-[300px] min-w-[180px] object-cover transition group-hover/media:opacity-95 sm:max-w-[340px]"
            />
          </button>
          <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 transition group-hover/media:opacity-100">
            <button
              type="button"
              onClick={handleDownload}
              aria-label="ছবি ডাউনলোড করুন"
              title="ডাউনলোড"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-black/80"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="বড় করে দেখুন"
              title="বড় করে দেখুন"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-black/80"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-black">
          <video
            src={url}
            controls
            playsInline
            preload="metadata"
            className="max-h-[300px] w-full max-w-[300px] min-w-[220px] sm:max-w-[340px]"
          />
          <div className="flex items-center justify-between gap-2 bg-black/80 px-2.5 py-1.5 text-[11px] text-white/85">
            <span className="truncate">{fileName || 'ভিডিও'}</span>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-teal-300 hover:text-teal-200"
            >
              <Download className="h-3.5 w-3.5" />
              সেভ
            </button>
          </div>
        </div>
      )}

      {/* Lightbox for full-size photo viewing */}
      {lightboxOpen && mediaType === 'image' && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="ছবি প্রিভিউ"
        >
          <div className="mb-3 flex w-full max-w-4xl items-center justify-between gap-3 text-white">
            <span className="truncate text-sm font-medium">{fileName || 'ছবি'}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-sm font-medium text-white transition hover:bg-white/25"
              >
                <Download className="h-4 w-4" />
                ডাউনলোড
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="বন্ধ করুন"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <img
            src={url}
            alt={fileName || 'পাঠানো ছবি'}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
};
