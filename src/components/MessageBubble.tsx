import React, { useMemo, useState } from 'react';
import { Reply, Trash2, Check, X } from 'lucide-react';
import type { ChatMessage, MemberProfile, ReplyTarget } from '../lib/types';
import { formatMessageTime } from '../lib/constants';
import { Avatar } from './Avatar';
import { VoiceMessagePlayer } from './VoiceMessagePlayer';
import { MediaMessageView } from './MediaMessageView';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  isAdmin: boolean;
  isMentioningMe: boolean;
  members: MemberProfile[];
  senderProfile?: MemberProfile;
  senderIsOnline: boolean;
  onReply: (target: ReplyTarget) => void;
  onDelete: (message: ChatMessage) => Promise<void>;
  onOpenProfile: (member: MemberProfile) => void;
  audioUrlCache: React.MutableRefObject<Map<string, string>>;
  mediaUrlCache: React.MutableRefObject<Map<string, string>>;
  activeAudioRef: React.MutableRefObject<HTMLAudioElement | null>;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderRichText(
  text: string,
  members: MemberProfile[],
  isOwn: boolean,
  onOpenProfile: (member: MemberProfile) => void,
): React.ReactNode {
  const sortedMembers = [...members]
    .filter((m) => m.displayName.trim().length > 0)
    .sort((a, b) => b.displayName.length - a.displayName.length);

  const mentionPatterns = sortedMembers.map((m) => `@${escapeRegex(m.displayName.trim())}`);
  const patternParts = ['https?:\\/\\/[^\\s]+'];
  if (mentionPatterns.length > 0) {
    patternParts.push(...mentionPatterns);
  } else {
    patternParts.push('@[^\\s]+');
  }
  const combinedRegex = new RegExp(`(${patternParts.join('|')})`, 'gi');
  const membersByLowerName = new Map(
    sortedMembers.map((m) => [m.displayName.trim().toLowerCase(), m]),
  );

  const parts = text.split(combinedRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-current/60 underline-offset-2 hover:decoration-current break-all"
        >
          {part}
        </a>
      );
    }
    if (part.startsWith('@') && part.length > 1) {
      const target = membersByLowerName.get(part.slice(1).trim().toLowerCase());
      if (target) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onOpenProfile(target)}
            className={`inline rounded-md px-1 font-semibold transition ${
              isOwn
                ? 'bg-white/20 text-white hover:bg-white/30'
                : 'bg-[#0F766E]/12 text-[#0F766E] hover:bg-[#0F766E]/20 dark:bg-teal-400/18 dark:text-teal-200 dark:hover:bg-teal-400/25'
            }`}
          >
            {part}
          </button>
        );
      }
      return (
        <span
          key={idx}
          className={`font-semibold ${
            isOwn ? 'text-teal-100' : 'text-[#0F766E] dark:text-teal-300'
          }`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  isAdmin,
  isMentioningMe,
  members,
  senderProfile,
  senderIsOnline,
  onReply,
  onDelete,
  onOpenProfile,
  audioUrlCache,
  mediaUrlCache,
  activeAudioRef,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const displayName = senderProfile?.displayName || message.senderName;
  const timeText = message.createdAt
    ? formatMessageTime(message.createdAt.toDate())
    : 'পাঠানো হচ্ছে...';

  const richContent = useMemo(
    () => (message.text ? renderRichText(message.text, members, isOwn, onOpenProfile) : null),
    [message.text, members, isOwn, onOpenProfile],
  );

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(message);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const handleAvatarClick = () => {
    if (senderProfile) onOpenProfile(senderProfile);
  };

  const handleReplyClick = () => {
    const preview =
      message.type === 'voice'
        ? 'ভয়েস মেসেজ'
        : message.type === 'image'
          ? message.text ? `ছবি: ${message.text.slice(0, 70)}` : 'ছবি'
          : message.type === 'video'
            ? message.text ? `ভিডিও: ${message.text.slice(0, 70)}` : 'ভিডিও'
            : message.text.replace(/\s+/g, ' ').slice(0, 100);
    onReply({
      id: message.id,
      senderName: displayName,
      preview,
    });
  };

  const isMedia = message.type === 'image' || message.type === 'video';

  return (
    <div
      className={`group flex items-end gap-2 px-3 py-1 transition sm:gap-2.5 sm:px-5 ${
        isOwn ? 'flex-row-reverse' : 'flex-row'
      } ${
        isMentioningMe && !isOwn
          ? 'bg-amber-50/75 dark:bg-amber-500/10'
          : ''
      }`}
    >
      {/* Sender Logo / Profile Pic beside EVERY message (both incoming & outgoing) */}
      <button
        type="button"
        onClick={handleAvatarClick}
        disabled={!senderProfile}
        aria-label={`${displayName}-এর প্রোফাইল দেখুন`}
        title={displayName}
        className="mb-1 shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
      >
        <Avatar
          name={displayName}
          avatarData={senderProfile?.avatarData}
          avatarUrl={senderProfile?.avatarUrl}
          color={senderProfile?.avatarColor || message.senderAvatarColor}
          size="sm"
          showOnlineStatus={Boolean(senderProfile)}
          isOnline={senderIsOnline}
        />
      </button>

      <div className={`flex max-w-[80%] flex-col sm:max-w-[66%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {/* Sender Name & Time right beside/above every message */}
        <div
          className={`mb-1 flex flex-wrap items-baseline gap-2 px-1 text-xs ${
            isOwn ? 'justify-end' : 'justify-start'
          }`}
        >
          <button
            type="button"
            onClick={handleAvatarClick}
            disabled={!senderProfile}
            className="font-semibold text-[#1E2A26] hover:underline disabled:no-underline dark:text-slate-100"
          >
            {displayName}
          </button>
          {isMentioningMe && !isOwn && (
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              আপনাকে মেনশন করেছেন
            </span>
          )}
          <span className="text-[11px] text-[#5C6B66] tabular-nums dark:text-slate-400">
            {timeText}
          </span>
        </div>

        {/* Bubble + Action buttons row */}
        <div className={`flex items-center gap-1.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
          <div
            className={`rounded-2xl text-[15px] leading-relaxed ${
              isMedia ? 'p-2' : 'px-3.5 py-2.5'
            } ${
              isOwn
                ? 'rounded-br-sm bg-[#0F766E] text-white'
                : 'rounded-bl-sm border border-[#E5E8E4] bg-white text-[#141C1A] dark:border-white/10 dark:bg-[#192320] dark:text-[#EDF2F0]'
            }`}
          >
            {/* Reply quote */}
            {message.replyToId && (
              <div
                className={`mb-2 rounded-lg px-2.5 py-1.5 text-xs ${
                  isOwn
                    ? 'bg-black/15 text-teal-50'
                    : 'bg-[#F1F4F2] text-[#374642] dark:bg-white/8 dark:text-slate-300'
                }`}
              >
                <p className="font-semibold">{message.replyToName}</p>
                <p className="truncate opacity-85">{message.replyToPreview}</p>
              </div>
            )}

            {/* Message Payload */}
            {message.type === 'voice' ? (
              <VoiceMessagePlayer
                messageId={message.id}
                durationSec={message.voiceDurationSec}
                isOwn={isOwn}
                audioUrlCache={audioUrlCache}
                activeAudioRef={activeAudioRef}
              />
            ) : isMedia ? (
              <div>
                <MediaMessageView
                  messageId={message.id}
                  mediaType={message.type === 'video' ? 'video' : 'image'}
                  mimeType={message.mediaMimeType || (message.type === 'video' ? 'video/mp4' : 'image/jpeg')}
                  chunkCount={message.mediaChunkCount || 1}
                  fileName={message.mediaFileName}
                  isOwn={isOwn}
                  mediaUrlCache={mediaUrlCache}
                />
                {richContent && (
                  <p className="mt-2 px-1.5 pb-0.5 whitespace-pre-wrap break-words">
                    {richContent}
                  </p>
                )}
              </div>
            ) : (
              <p className="whitespace-pre-wrap break-words">{richContent}</p>
            )}
          </div>

          {/* Hover / Tap actions: Reply for all, Delete strictly for Admin */}
          <div className="flex shrink-0 items-center gap-1">
            {!confirmDelete && (
              <button
                type="button"
                onClick={handleReplyClick}
                aria-label="উত্তর দিন"
                title="উত্তর দিন"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C6B66] opacity-70 transition hover:bg-[#E7ECE9] hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 dark:text-slate-400 dark:hover:bg-white/10"
              >
                <Reply className="h-3.5 w-3.5" />
              </button>
            )}

            {isAdmin &&
              (confirmDelete ? (
                <div className="flex items-center gap-1 rounded-lg border border-red-200 bg-white p-0.5 dark:border-red-500/30 dark:bg-[#1E2725]">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={deleting}
                    aria-label="মুছে ফেলা নিশ্চিত করুন"
                    title="মুছে ফেলুন"
                    className="flex h-7 w-7 items-center justify-center rounded-md bg-red-600 text-white transition hover:bg-red-700 disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    aria-label="বাতিল করুন"
                    title="বাতিল"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="মেসেজ মুছে ফেলুন"
                  title="মেসেজ মুছুন (শুধু অ্যাডমিন)"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-red-500 opacity-75 transition hover:bg-red-50 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 dark:text-red-400 dark:hover:bg-red-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
