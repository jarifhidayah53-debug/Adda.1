import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Mic,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { QUICK_EMOJIS, VALIDATION, formatDuration } from '../lib/constants';
import { blobToBase64, pickSupportedAudioMimeType } from '../lib/audio';
import { formatFileSize, prepareChatImage, prepareChatVideo } from '../lib/media';
import type { MemberProfile, PreparedMedia, ReplyTarget } from '../lib/types';
import { Avatar } from './Avatar';

interface ComposerProps {
  members: MemberProfile[];
  currentUserId: string;
  isMemberOnline: (member: MemberProfile) => boolean;
  onSendText: (text: string, replyTo: ReplyTarget | null) => Promise<void>;
  onSendVoice: (
    audioBase64: string,
    mimeType: string,
    durationSec: number,
    replyTo: ReplyTarget | null,
  ) => Promise<void>;
  onSendMedia: (
    media: PreparedMedia,
    caption: string,
    replyTo: ReplyTarget | null,
  ) => Promise<void>;
  replyTo: ReplyTarget | null;
  onClearReply: () => void;
  disabled?: boolean;
}

const MAX_RECORD_SECONDS = 60;

interface MentionTrigger {
  start: number;
  end: number;
  query: string;
}

function detectMentionTrigger(value: string, cursorPos: number): MentionTrigger | null {
  const before = value.slice(0, cursorPos);
  const atIdx = before.lastIndexOf('@');
  if (atIdx === -1) return null;
  // Require start of string or whitespace before '@'
  if (atIdx > 0 && !/\s/.test(before[atIdx - 1])) return null;
  const query = before.slice(atIdx + 1);
  // Stop suggesting if user typed newline or double spaces after query
  if (/\n/.test(query) || query.length > 32) return null;
  return { start: atIdx, end: cursorPos, query };
}

export const Composer: React.FC<ComposerProps> = ({
  members,
  currentUserId,
  isMemberOnline,
  onSendText,
  onSendVoice,
  onSendMedia,
  replyTo,
  onClearReply,
  disabled = false,
}) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [preparingMedia, setPreparingMedia] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<PreparedMedia | null>(null);

  const [mentionTrigger, setMentionTrigger] = useState<MentionTrigger | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const shouldSendOnStopRef = useRef<boolean>(false);
  const activeMimeRef = useRef<string>('audio/webm');

  useEffect(() => {
    if (replyTo) {
      textareaRef.current?.focus();
    }
  }, [replyTo]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Revoke preview URL when pendingMedia changes or clears
  useEffect(() => {
    return () => {
      if (pendingMedia?.previewUrl) {
        URL.revokeObjectURL(pendingMedia.previewUrl);
      }
    };
  }, [pendingMedia]);

  const mentionCandidates = useMemo(() => {
    if (!mentionTrigger) return [];
    const q = mentionTrigger.query.trim().toLowerCase();
    return members
      .filter((m) => m.uid !== currentUserId)
      .concat(members.filter((m) => m.uid === currentUserId))
      .filter((m) => !q || m.displayName.toLowerCase().includes(q))
      .slice(0, 6);
  }, [mentionTrigger, members, currentUserId]);

  useEffect(() => {
    setMentionIndex(0);
  }, [mentionTrigger?.query]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextVal = e.target.value;
    setText(nextVal);
    adjustTextareaHeight();
    const cursor = e.target.selectionStart ?? nextVal.length;
    setMentionTrigger(detectMentionTrigger(nextVal, cursor));
  };

  const insertMention = (member: MemberProfile) => {
    if (!mentionTrigger) return;
    const before = text.slice(0, mentionTrigger.start);
    const after = text.slice(mentionTrigger.end);
    const insertion = `@${member.displayName} `;
    const nextText = `${before}${insertion}${after}`.slice(0, VALIDATION.MESSAGE_TEXT_MAX);
    setText(nextText);
    setMentionTrigger(null);
    window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const pos = Math.min(nextText.length, before.length + insertion.length);
      el.setSelectionRange(pos, pos);
      adjustTextareaHeight();
    }, 0);
  };

  const openMentionPicker = () => {
    setShowEmojis(false);
    setShowAttachMenu(false);
    const el = textareaRef.current;
    const pos = el?.selectionStart ?? text.length;
    const needsSpace = pos > 0 && !/\s/.test(text[pos - 1]);
    const insert = needsSpace ? ' @' : '@';
    const nextText = `${text.slice(0, pos)}${insert}${text.slice(pos)}`.slice(
      0,
      VALIDATION.MESSAGE_TEXT_MAX,
    );
    const nextCursor = Math.min(nextText.length, pos + insert.length);
    setText(nextText);
    setMentionTrigger(detectMentionTrigger(nextText, nextCursor));
    window.setTimeout(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
      adjustTextareaHeight();
    }, 0);
  };

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setShowAttachMenu(false);
    if (!file) return;
    setMicError(null);
    setPreparingMedia(true);
    try {
      const prepared = await prepareChatImage(file);
      setPendingMedia(prepared);
      textareaRef.current?.focus();
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'ছবি প্রস্তুত করা যায়নি।');
    } finally {
      setPreparingMedia(false);
    }
  };

  const handleSelectVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setShowAttachMenu(false);
    if (!file) return;
    setMicError(null);
    setPreparingMedia(true);
    try {
      const prepared = await prepareChatVideo(file);
      setPendingMedia(prepared);
      textareaRef.current?.focus();
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'ভিডিও প্রস্তুত করা যায়নি।');
    } finally {
      setPreparingMedia(false);
    }
  };

  const handleSend = async () => {
    if (sending || preparingMedia || disabled) return;
    setMicError(null);
    setShowEmojis(false);
    setShowAttachMenu(false);
    setMentionTrigger(null);

    if (pendingMedia) {
      setSending(true);
      try {
        await onSendMedia(
          pendingMedia,
          text.trim().slice(0, VALIDATION.MESSAGE_TEXT_MAX),
          replyTo,
        );
        setPendingMedia(null);
        setText('');
        onClearReply();
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      } catch (err) {
        setMicError(err instanceof Error ? err.message : 'ফাইল পাঠানো যায়নি।');
      } finally {
        setSending(false);
      }
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      await onSendText(trimmed.slice(0, VALIDATION.MESSAGE_TEXT_MAX), replyTo);
      setText('');
      onClearReply();
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'মেসেজ পাঠানো যায়নি।');
    } finally {
      setSending(false);
    }
  };

  const cleanupRecordingStream = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const startRecording = async () => {
    if (disabled || sending || preparingMedia || isRecording) return;
    setMicError(null);
    setShowEmojis(false);
    setShowAttachMenu(false);
    setMentionTrigger(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('আপনার ব্রাউজার ভয়েস রেকর্ডিং সমর্থন করে না।');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      activeMimeRef.current = mimeType;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, {
          mimeType,
          audioBitsPerSecond: 20000,
        });
      } catch {
        recorder = new MediaRecorder(stream);
        activeMimeRef.current = recorder.mimeType || 'audio/webm';
      }

      chunksRef.current = [];
      shouldSendOnStopRef.current = false;
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const sendIt = shouldSendOnStopRef.current;
        const durationSec = Math.max(0.5, (Date.now() - recordStartRef.current) / 1000);
        const chunks = chunksRef.current;
        const finalMime = recorder.mimeType || activeMimeRef.current || 'audio/webm';
        cleanupRecordingStream();
        setIsRecording(false);
        setRecordSeconds(0);

        if (!sendIt || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size < 120) {
          setMicError('ভয়েসটি খুব ছোট হয়েছে। আরেকটু বড় করে বলুন।');
          return;
        }

        setSending(true);
        try {
          const base64 = await blobToBase64(blob);
          if (base64.length > VALIDATION.VOICE_BASE64_MAX) {
            setMicError('ভয়েস মেসেজটি অনেক বড়। একটু ছোট করে রেকর্ড করুন।');
            return;
          }
          await onSendVoice(
            base64,
            finalMime.slice(0, VALIDATION.VOICE_MIME_MAX),
            Math.min(VALIDATION.VOICE_DURATION_MAX, Number(durationSec.toFixed(1))),
            replyTo,
          );
          onClearReply();
        } catch (err) {
          setMicError(err instanceof Error ? err.message : 'ভয়েস পাঠানো যায়নি।');
        } finally {
          setSending(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);

      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(elapsed);
        if (elapsed >= MAX_RECORD_SECONDS) {
          shouldSendOnStopRef.current = true;
          recorder.stop();
        }
      }, 250);
    } catch {
      cleanupRecordingStream();
      setIsRecording(false);
      setMicError('মাইক্রোফোন ব্যবহারের অনুমতি দিন।');
    }
  };

  const cancelRecording = () => {
    shouldSendOnStopRef.current = false;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupRecordingStream();
      setIsRecording(false);
      setRecordSeconds(0);
    }
  };

  const finishAndSendRecording = () => {
    shouldSendOnStopRef.current = true;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const showSendButton = text.trim().length > 0 || Boolean(pendingMedia);

  return (
    <div className="relative shrink-0 border-t border-[#E5E8E4] bg-white px-3 pt-2.5 pb-safe sm:px-5 dark:border-white/10 dark:bg-[#131B19]">
      {/* Hidden Gallery Pickers */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleSelectImage(e)}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => void handleSelectVideo(e)}
        className="hidden"
      />

      {/* @Mention Suggestions Popover */}
      {mentionTrigger && mentionCandidates.length > 0 && !isRecording && (
        <div
          className="absolute right-3 bottom-full left-3 z-30 mb-2 max-w-sm overflow-hidden rounded-2xl border border-[#E5E8E4] bg-white shadow-lg sm:right-auto sm:left-5 sm:w-72 dark:border-white/15 dark:bg-[#192320]"
          role="listbox"
          aria-label="কাকে মেনশন করবেন"
        >
          <div className="border-b border-[#E5E8E4] px-3 py-1.5 text-[11px] font-semibold text-[#5C6B66] dark:border-white/10 dark:text-slate-400">
            মেনশন করুন (@)
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {mentionCandidates.map((member, idx) => {
              const active = idx === mentionIndex;
              const online = isMemberOnline(member);
              return (
                <button
                  key={member.uid}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertMention(member);
                  }}
                  className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition ${
                    active
                      ? 'bg-[#0F766E]/10 text-[#0F766E] dark:bg-teal-400/15 dark:text-teal-200'
                      : 'text-[#141C1A] hover:bg-[#F1F4F2] dark:text-[#EDF2F0] dark:hover:bg-white/6'
                  }`}
                >
                  <Avatar
                    name={member.displayName}
                    avatarData={member.avatarData}
                    avatarUrl={member.avatarUrl}
                    color={member.avatarColor}
                    size="sm"
                    showOnlineStatus
                    isOnline={online}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{member.displayName}</p>
                    <p className="truncate text-[11px] text-[#5C6B66] dark:text-slate-400">
                      {online ? 'এখন অনলাইন' : member.statusText || 'অফলাইন'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Attach Photo / Video Popover */}
      {showAttachMenu && !isRecording && (
        <div className="absolute bottom-full left-3 z-30 mb-2 w-56 overflow-hidden rounded-2xl border border-[#E5E8E4] bg-white p-1.5 shadow-lg sm:left-5 dark:border-white/15 dark:bg-[#192320]">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#141C1A] transition hover:bg-[#F1F4F2] dark:text-[#EDF2F0] dark:hover:bg-white/10"
          >
            <ImageIcon className="h-4 w-4 text-[#0F766E] dark:text-teal-300" />
            <span>ছবি পাঠান (গ্যালারি)</span>
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#141C1A] transition hover:bg-[#F1F4F2] dark:text-[#EDF2F0] dark:hover:bg-white/10"
          >
            <Film className="h-4 w-4 text-[#0F766E] dark:text-teal-300" />
            <span>ভিডিও পাঠান (সর্বোচ্চ ২ MB)</span>
          </button>
        </div>
      )}

      {/* Reply Preview */}
      {replyTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#F4F6F4] px-3 py-2 text-xs dark:bg-white/6">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[#0F766E] dark:text-teal-300">
              {replyTo.senderName}-এর মেসেজে উত্তর
            </p>
            <p className="truncate text-[#5C6B66] dark:text-slate-300">{replyTo.preview}</p>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            aria-label="উত্তর বাতিল করুন"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5C6B66] hover:bg-black/5 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Pending Photo / Video Preview */}
      {pendingMedia && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-[#E5E8E4] bg-[#F6F7F5] p-2 dark:border-white/10 dark:bg-white/6">
          {pendingMedia.mediaType === 'image' ? (
            <img
              src={pendingMedia.previewUrl}
              alt="নির্বাচিত ছবি"
              className="h-14 w-14 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <video
              src={pendingMedia.previewUrl}
              className="h-14 w-20 shrink-0 rounded-lg bg-black object-cover"
              muted
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#141C1A] dark:text-[#EDF2F0]">
              {pendingMedia.mediaType === 'image' ? 'ছবি প্রস্তুত' : 'ভিডিও প্রস্তুত'}
            </p>
            <p className="truncate text-xs text-[#5C6B66] tabular-nums dark:text-slate-400">
              {pendingMedia.fileName} · {formatFileSize(pendingMedia.sizeBytes)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPendingMedia(null)}
            aria-label="ফাইল বাতিল করুন"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C6B66] hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Preparing Media Spinner */}
      {preparingMedia && (
        <div className="mb-2 flex items-center gap-2 px-1 text-xs font-medium text-[#0F766E] dark:text-teal-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>ফাইল প্রস্তুত হচ্ছে...</span>
        </div>
      )}

      {/* Mic / Send Error */}
      {micError && (
        <p className="mb-2 px-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          {micError}
        </p>
      )}

      {/* Emoji Quick Picker */}
      {showEmojis && !isRecording && (
        <div className="mb-2 grid grid-cols-8 gap-1 rounded-xl border border-[#E5E8E4] bg-[#F9FAF8] p-2 sm:w-fit dark:border-white/10 dark:bg-[#192320]">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                setText((prev) => `${prev}${emoji}`.slice(0, VALIDATION.MESSAGE_TEXT_MAX));
                textareaRef.current?.focus();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-lg transition hover:bg-black/5 dark:hover:bg-white/10"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Active Recording Mode OR Standard Text/Media Composer */}
      {isRecording ? (
        <div className="flex min-h-[48px] items-center gap-3 rounded-2xl border border-red-200 bg-red-50/70 px-3 py-1.5 dark:border-red-500/30 dark:bg-red-950/30">
          <button
            type="button"
            onClick={cancelRecording}
            aria-label="রেকর্ডিং বাতিল করুন"
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-red-600 transition hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-500/20"
          >
            <Trash2 className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-600 animate-pulse" />
            <span className="text-sm font-semibold text-red-700 tabular-nums dark:text-red-300">
              {formatDuration(recordSeconds)}
            </span>
            <div className="flex h-6 flex-1 items-center gap-[3px] overflow-hidden">
              {Array.from({ length: 18 }).map((_, i) => (
                <span
                  key={i}
                  style={{ animationDelay: `${(i % 6) * 0.12}s` }}
                  className="animate-adda-wave h-full w-1 rounded-full bg-red-500/75"
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={finishAndSendRecording}
            aria-label="ভয়েস পাঠান"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59]"
          >
            <Send className="h-4 w-4" />
            <span>পাঠান</span>
          </button>
        </div>
      ) : (
        <div className="flex items-end gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setShowAttachMenu((prev) => !prev);
              setShowEmojis(false);
              setMentionTrigger(null);
            }}
            disabled={disabled || preparingMedia}
            aria-label="ছবি বা ভিডিও পাঠান"
            title="ছবি বা ভিডিও পাঠান"
            className={`flex min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-xl transition sm:min-w-[44px] ${
              showAttachMenu
                ? 'bg-[#0F766E]/10 text-[#0F766E] dark:bg-teal-400/15 dark:text-teal-300'
                : 'text-[#5C6B66] hover:bg-[#F1F4F2] dark:text-slate-400 dark:hover:bg-white/10'
            }`}
          >
            <ImagePlus className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={openMentionPicker}
            disabled={disabled}
            aria-label="কাউকে @ মেনশন করুন"
            title="মেনশন করুন (@)"
            className="hidden min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[#5C6B66] transition hover:bg-[#F1F4F2] sm:flex dark:text-slate-400 dark:hover:bg-white/10"
          >
            <AtSign className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowEmojis((prev) => !prev);
              setShowAttachMenu(false);
            }}
            aria-label="ইমোজি"
            className={`hidden min-h-[44px] min-w-[40px] shrink-0 items-center justify-center rounded-xl transition sm:flex ${
              showEmojis
                ? 'bg-[#0F766E]/10 text-[#0F766E] dark:bg-teal-400/15 dark:text-teal-300'
                : 'text-[#5C6B66] hover:bg-[#F1F4F2] dark:text-slate-400 dark:hover:bg-white/10'
            }`}
          >
            <Smile className="h-5 w-5" />
          </button>

          <div className="flex min-h-[44px] flex-1 items-end rounded-2xl border border-[#D9DFDA] bg-[#F6F7F5] px-3.5 py-2 focus-within:border-[#0F766E] focus-within:bg-white dark:border-white/15 dark:bg-white/6 dark:focus-within:border-teal-400 dark:focus-within:bg-[#1B2522]">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={handleTextChange}
              onClick={(e) => {
                const cursor = e.currentTarget.selectionStart ?? text.length;
                setMentionTrigger(detectMentionTrigger(text, cursor));
              }}
              onKeyDown={(e) => {
                if (mentionTrigger && mentionCandidates.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setMentionIndex((prev) => (prev + 1) % mentionCandidates.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setMentionIndex(
                      (prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length,
                    );
                    return;
                  }
                  if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    insertMention(mentionCandidates[mentionIndex]);
                    return;
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setMentionTrigger(null);
                    return;
                  }
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              maxLength={VALIDATION.MESSAGE_TEXT_MAX}
              rows={1}
              disabled={disabled || sending}
              placeholder={pendingMedia ? 'ক্যাপশন লিখুন (ঐচ্ছিক)...' : 'মেসেজ লিখুন বা @ দিয়ে মেনশন করুন...'}
              className="max-h-32 w-full resize-none bg-transparent text-[15px] leading-snug text-[#141C1A] placeholder-[#6B7A75] outline-none dark:text-[#EDF2F0] dark:placeholder-slate-400"
            />
          </div>

          {showSendButton ? (
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={sending || preparingMedia || disabled}
              aria-label="পাঠান"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white transition hover:bg-[#115E59] active:scale-95 disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startRecording()}
              disabled={sending || preparingMedia || disabled}
              aria-label="ভয়েস রেকর্ড করুন"
              title="ভয়েস পাঠাতে চাপুন"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white transition hover:bg-[#115E59] active:scale-95 disabled:opacity-60"
            >
              <Mic className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
