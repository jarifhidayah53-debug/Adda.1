import React, { useState } from 'react';
import { X, Users, ChevronRight, UserPen, Share2, Check, UploadCloud } from 'lucide-react';
import type { MemberProfile } from '../lib/types';
import { APP_VERSION_NAME, formatLastSeen, toBengaliNumber } from '../lib/constants';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';
import { IS_NATIVE_APK } from '../lib/firebase';

interface MembersPanelProps {
  onlineMembers: MemberProfile[];
  offlineMembers: MemberProfile[];
  currentUserId: string;
  currentProfile: MemberProfile | null;
  onSelectMember: (member: MemberProfile) => void;
  onOpenMyProfile: () => void;
  isDrawer?: boolean;
  onClose?: () => void;
  isAdmin: boolean;
  onOpenUpdateManager?: () => void;
}

export const MembersPanel: React.FC<MembersPanelProps> = ({
  onlineMembers,
  offlineMembers,
  currentUserId,
  currentProfile,
  onSelectMember,
  onOpenMyProfile,
  isDrawer = false,
  onClose,
  isAdmin,
  onOpenUpdateManager,
}) => {
  const totalCount = onlineMembers.length + offlineMembers.length;
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.origin;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'আড্ডা',
          text: 'আড্ডা অ্যাপে যোগ দাও — একসাথে চ্যাট, ভয়েস, ছবি ও ভিডিও শেয়ার করি!',
          url,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const renderMemberRow = (member: MemberProfile, online: boolean) => {
    const isMe = member.uid === currentUserId;
    const lastSeenMs = member.lastSeen ? member.lastSeen.toMillis() : null;

    return (
      <button
        key={member.uid}
        type="button"
        onClick={() => {
          onSelectMember(member);
          if (isDrawer && onClose) onClose();
        }}
        className="group flex min-h-[56px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-[#F1F4F2] active:bg-[#E7ECE9] dark:hover:bg-white/6 dark:active:bg-white/10"
      >
        <Avatar
          name={member.displayName}
          avatarData={member.avatarData}
          avatarUrl={member.avatarUrl}
          color={member.avatarColor}
          size="md"
          showOnlineStatus
          isOnline={online}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="truncate text-sm font-semibold text-[#141C1A] dark:text-[#EDF2F0]">
              {member.displayName}
            </span>
            {isMe && (
              <span className="shrink-0 text-[11px] font-medium text-[#0F766E] dark:text-teal-300">
                (আপনি)
              </span>
            )}
          </div>
          <p className="truncate text-xs text-[#5C6B66] dark:text-slate-400">
            {member.statusText
              ? member.statusText
              : formatLastSeen(lastSeenMs, online)}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#94A39E] opacity-0 transition group-hover:opacity-100 dark:text-slate-500" />
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-[#131B19]">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E5E8E4] px-4 dark:border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/src/assets/images/adda_app_icon_1798395341624.jpg"
            alt="আড্ডা"
            className="h-9 w-9 shrink-0 rounded-xl object-cover"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="truncate text-xl font-bold tracking-tight text-[#0F766E] dark:text-teal-300">
                আড্ডা
              </span>
            </div>
            <p className="truncate text-[11px] text-[#5C6B66] tabular-nums dark:text-slate-400">
              মোট {toBengaliNumber(totalCount)} জন সদস্য
            </p>
          </div>
        </div>
        {isDrawer && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="তালিকা বন্ধ করুন"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-300 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Scrollable active & offline members */}
      <div className="adda-scroll flex-1 overflow-y-auto px-3 py-4">
        {/* Active Now Section */}
        <section aria-label="এখন সক্রিয় সদস্যরা">
          <div className="mb-2 flex items-center justify-between px-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold text-[#15803D] dark:text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
              <span>এখন অনলাইনে আছেন</span>
            </h2>
            <span className="text-xs font-semibold text-[#15803D] tabular-nums dark:text-emerald-400">
              {toBengaliNumber(onlineMembers.length)} জন
            </span>
          </div>

          {onlineMembers.length > 0 ? (
            <div className="space-y-0.5">
              {onlineMembers.map((member) => renderMemberRow(member, true))}
            </div>
          ) : (
            <p className="px-2.5 py-3 text-xs text-[#5C6B66] dark:text-slate-400">
              এই মুহূর্তে কেউ অনলাইনে নেই।
            </p>
          )}
        </section>

        {/* Offline / Other Members Section */}
        {offlineMembers.length > 0 && (
          <section className="mt-6 border-t border-[#E5E8E4] pt-4 dark:border-white/10" aria-label="অন্যান্য সদস্যরা">
            <div className="mb-2 flex items-center justify-between px-2">
              <h2 className="flex items-center gap-1.5 text-xs font-semibold text-[#5C6B66] dark:text-slate-400">
                <Users className="h-3.5 w-3.5" />
                <span>অফলাইন</span>
              </h2>
              <span className="text-xs font-medium text-[#5C6B66] tabular-nums dark:text-slate-400">
                {toBengaliNumber(offlineMembers.length)} জন
              </span>
            </div>
            <div className="space-y-0.5 opacity-80">
              {offlineMembers.map((member) => renderMemberRow(member, false))}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Footer: Share + Install App + My Profile */}
      <div className="shrink-0 space-y-2 border-t border-[#E5E8E4] p-3 pb-safe dark:border-white/10">
        <div className="flex flex-col gap-2">
          {!IS_NATIVE_APK &&
            typeof window !== 'undefined' &&
            window.location.hostname !== 'localhost' &&
            window.location.hostname !== '127.0.0.1' && (
              <button
                type="button"
                onClick={() => void handleShare()}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5E8E4] bg-white px-3.5 py-2 text-sm font-medium text-[#141C1A] transition hover:bg-[#F4F6F4] dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:hover:bg-white/10"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#16A34A]" />
                    <span>লিংক কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 text-[#0F766E] dark:text-teal-300" />
                    <span>বন্ধুদের শেয়ার করুন</span>
                  </>
                )}
              </button>
            )}
          <PWAInstallButton variant="sidebar" />
          {isAdmin && onOpenUpdateManager && (
            <button
              type="button"
              onClick={() => {
                onOpenUpdateManager();
                if (isDrawer && onClose) onClose();
              }}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/8 px-3.5 py-2 text-sm font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/14 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-400/16"
            >
              <UploadCloud className="h-4 w-4" />
              <span>অ্যাপ আপডেট প্রকাশ করুন</span>
            </button>
          )}
        </div>

        {currentProfile && (
          <button
            type="button"
            onClick={() => {
              onOpenMyProfile();
              if (isDrawer && onClose) onClose();
            }}
            className="flex min-h-[52px] w-full items-center gap-3 rounded-xl bg-[#F4F6F4] px-3 py-2 text-left transition hover:bg-[#EBF0ED] dark:bg-white/6 dark:hover:bg-white/10"
          >
            <Avatar
              name={currentProfile.displayName}
              avatarData={currentProfile.avatarData}
              avatarUrl={currentProfile.avatarUrl}
              color={currentProfile.avatarColor}
              size="sm"
              showOnlineStatus
              isOnline
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#141C1A] dark:text-[#EDF2F0]">
                {currentProfile.displayName}
              </p>
              <p className="truncate text-[11px] text-[#5C6B66] dark:text-slate-400">
                {isAdmin ? 'অ্যাডমিন · প্রোফাইল দেখুন' : 'প্রোফাইল সম্পাদনা করুন'}
              </p>
            </div>
            <UserPen className="h-4 w-4 shrink-0 text-[#5C6B66] dark:text-slate-400" />
          </button>
        )}

        <p className="text-center text-[11px] text-[#7D8C86] tabular-nums dark:text-slate-500">
          আড্ডা v{toBengaliNumber(APP_VERSION_NAME)}
        </p>
      </div>
    </div>
  );
};
