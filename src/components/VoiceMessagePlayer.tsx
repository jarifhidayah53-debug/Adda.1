import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Play, Pause, Loader2, Mic } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { base64ToBlobUrl, getWaveformBars } from '../lib/audio';
import { formatDuration } from '../lib/constants';
import type { VoiceClip } from '../lib/types';

interface VoiceMessagePlayerProps {
  messageId: string;
  durationSec: number;
  isOwn: boolean;
  audioUrlCache: React.MutableRefObject<Map<string, string>>;
  activeAudioRef: React.MutableRefObject<HTMLAudioElement | null>;
}

export const VoiceMessagePlayer: React.FC<VoiceMessagePlayerProps> = ({
  messageId,
  durationSec,
  isOwn,
  audioUrlCache,
  activeAudioRef,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState(durationSec || 1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const bars = useMemo(() => getWaveformBars(messageId, 24), [messageId]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        if (activeAudioRef.current === audioRef.current) {
          activeAudioRef.current = null;
        }
      }
    };
  }, [activeAudioRef]);

  const ensureAudioElement = async (): Promise<HTMLAudioElement | null> => {
    if (audioRef.current) return audioRef.current;

    let url = audioUrlCache.current.get(messageId);
    if (!url) {
      setIsLoading(true);
      setErrorMsg(null);
      const clipPath = `voiceClips/${messageId}`;
      try {
        const snap = await getDoc(doc(db, 'voiceClips', messageId));
        if (!snap.exists()) {
          setErrorMsg('ভয়েস ক্লিপটি পাওয়া যায়নি।');
          return null;
        }
        const clip = snap.data() as VoiceClip;
        url = base64ToBlobUrl(clip.audioBase64, clip.mimeType);
        audioUrlCache.current.set(messageId, url);
      } catch (error) {
        setErrorMsg('ভয়েস লোড করা যায়নি।');
        handleFirestoreError(error, OperationType.GET, clipPath);
      } finally {
        setIsLoading(false);
      }
    }

    const audio = new Audio(url);
    audio.preload = 'metadata';

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setActualDuration(audio.duration);
      }
    });
    audio.addEventListener('timeupdate', () => {
      setCurrentTime(audio.currentTime);
    });
    audio.addEventListener('ended', () => {
      setIsPlaying(false);
      setCurrentTime(0);
      if (activeAudioRef.current === audio) {
        activeAudioRef.current = null;
      }
    });
    audio.addEventListener('pause', () => {
      setIsPlaying(false);
    });
    audio.addEventListener('play', () => {
      setIsPlaying(true);
    });

    audioRef.current = audio;
    return audio;
  };

  const togglePlay = async () => {
    if (isLoading) return;
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      return;
    }

    let audio: HTMLAudioElement | null = null;
    try {
      audio = await ensureAudioElement();
    } catch {
      return;
    }
    if (!audio) return;

    if (activeAudioRef.current && activeAudioRef.current !== audio) {
      activeAudioRef.current.pause();
    }
    activeAudioRef.current = audio;

    try {
      await audio.play();
    } catch {
      setErrorMsg('প্লে করা যায়নি। আবার চাপুন।');
      setIsPlaying(false);
    }
  };

  const handleSeek = async (ratio: number) => {
    const safeRatio = Math.max(0, Math.min(1, ratio));
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = safeRatio * audio.duration;
      setCurrentTime(audio.currentTime);
    } else if (!isLoading) {
      await togglePlay();
    }
  };

  const progress = actualDuration > 0 ? Math.min(1, currentTime / actualDuration) : 0;

  return (
    <div className="w-[230px] sm:w-[260px]">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          disabled={isLoading}
          aria-label={isPlaying ? 'ভয়েস থামান' : 'ভয়েস শুনুন'}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
            isOwn
              ? 'bg-white text-[#0F766E] hover:bg-teal-50'
              : 'bg-[#0F766E] text-white hover:bg-[#115E59] dark:bg-teal-500 dark:text-[#0E1413] dark:hover:bg-teal-400'
          }`}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div
            className="flex h-7 items-center gap-[3px] cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              handleSeek((e.clientX - rect.left) / rect.width);
            }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={Math.round(actualDuration)}
            aria-valuenow={Math.round(currentTime)}
            aria-label="ভয়েস অগ্রগতি"
          >
            {bars.map((height, idx) => {
              const barProgress = (idx + 1) / bars.length;
              const active = barProgress <= progress && (isPlaying || currentTime > 0);
              return (
                <span
                  key={idx}
                  style={{ height: `${Math.round(height * 100)}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    isOwn
                      ? active
                        ? 'bg-white'
                        : 'bg-white/40'
                      : active
                        ? 'bg-[#0F766E] dark:bg-teal-300'
                        : 'bg-[#0F766E]/25 dark:bg-white/25'
                  }`}
                />
              );
            })}
          </div>
          <div
            className={`mt-0.5 flex items-center justify-between text-[11px] tabular-nums ${
              isOwn ? 'text-teal-50' : 'text-[#5C6B66] dark:text-slate-400'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              <Mic className="h-3 w-3" />
              ভয়েস
            </span>
            <span>{formatDuration(isPlaying || currentTime > 0 ? currentTime : actualDuration)}</span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <p className={`mt-1.5 text-[11px] ${isOwn ? 'text-amber-100' : 'text-red-600 dark:text-red-400'}`}>
          {errorMsg}
        </p>
      )}
    </div>
  );
};
