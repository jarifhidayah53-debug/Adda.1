import React, { useEffect, useRef, useState } from 'react';
import { X, Camera, LogOut, Check, ShieldCheck, Trash2 } from 'lucide-react';
import type { MemberProfile } from '../lib/types';
import { AVATAR_COLORS, VALIDATION, formatLastSeen } from '../lib/constants';
import { compressAvatarImage } from '../lib/audio';
import { Avatar } from './Avatar';

interface ProfileModalProps {
  member: MemberProfile;
  isSelf: boolean;
  isOnline: boolean;
  isAdminViewer: boolean;
  memberIsAdmin: boolean;
  userEmail?: string | null;
  googlePhotoUrl?: string | null;
  onClose: () => void;
  onSave?: (updates: {
    displayName: string;
    bio: string;
    statusText: string;
    avatarColor: string;
    avatarData: string;
    avatarUrl: string;
  }) => Promise<void>;
  onSignOut?: () => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  member,
  isSelf,
  isOnline,
  isAdminViewer,
  memberIsAdmin,
  userEmail,
  googlePhotoUrl,
  onClose,
  onSave,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(member.displayName);
  const [statusText, setStatusText] = useState(member.statusText);
  const [bio, setBio] = useState(member.bio);
  const [avatarColor, setAvatarColor] = useState(member.avatarColor);
  const [avatarData, setAvatarData] = useState(member.avatarData);
  const [avatarUrl, setAvatarUrl] = useState(member.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDisplayName(member.displayName);
    setStatusText(member.statusText);
    setBio(member.bio);
    setAvatarColor(member.avatarColor);
    setAvatarData(member.avatarData);
    setAvatarUrl(member.avatarUrl);
  }, [member]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressAvatarImage(file);
      setAvatarData(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSave) return;
    const cleanName = displayName.trim();
    if (!cleanName) {
      setErrorMsg('আপনার নাম লিখুন।');
      return;
    }
    if (cleanName.length > VALIDATION.DISPLAY_NAME_MAX) {
      setErrorMsg(`নাম সর্বোচ্চ ${VALIDATION.DISPLAY_NAME_MAX} অক্ষরের মধ্যে রাখুন।`);
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        displayName: cleanName,
        bio: bio.trim().slice(0, VALIDATION.BIO_MAX),
        statusText: statusText.trim().slice(0, VALIDATION.STATUS_TEXT_MAX),
        avatarColor,
        avatarData,
        avatarUrl,
      });
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        onClose();
      }, 650);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'প্রোফাইল সেভ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const lastSeenMs = member.lastSeen ? member.lastSeen.toMillis() : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isSelf ? 'আমার প্রোফাইল' : `${member.displayName}-এর প্রোফাইল`}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#E5E8E4] bg-white sm:rounded-2xl dark:border-white/10 dark:bg-[#161F1D]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#E5E8E4] px-5 py-3.5 dark:border-white/10">
          <h2 className="text-base font-bold text-[#141C1A] dark:text-[#EDF2F0]">
            {isSelf ? 'আমার প্রোফাইল' : 'সদস্যের প্রোফাইল'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="adda-scroll max-h-[82dvh] overflow-y-auto p-5 pb-safe">
          {/* Avatar Header */}
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              {isSelf ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="গ্যালারি থেকে প্রোফাইল ছবি দিন"
                  className="group relative rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
                >
                  <Avatar
                    name={displayName || member.displayName}
                    avatarData={avatarData}
                    avatarUrl={avatarUrl}
                    color={avatarColor}
                    size="xl"
                    showOnlineStatus
                    isOnline={isOnline}
                  />
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35 text-white opacity-0 transition group-hover:opacity-100">
                    <Camera className="h-6 w-6" />
                  </span>
                </button>
              ) : (
                <Avatar
                  name={member.displayName}
                  avatarData={member.avatarData}
                  avatarUrl={member.avatarUrl}
                  color={member.avatarColor}
                  size="xl"
                  showOnlineStatus
                  isOnline={isOnline}
                />
              )}
              {isSelf && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="প্রোফাইল ছবি পরিবর্তন করুন"
                  className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#0F766E] text-white transition hover:bg-[#115E59] dark:border-[#161F1D]"
                >
                  <Camera className="h-4 w-4" />
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
            </div>

            {!isSelf && (
              <>
                <h3 className="mt-3 text-xl font-bold text-[#141C1A] dark:text-[#EDF2F0]">
                  {member.displayName}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#5C6B66] dark:text-slate-400">
                  <span className={isOnline ? 'font-medium text-[#15803D] dark:text-emerald-400' : ''}>
                    {formatLastSeen(lastSeenMs, isOnline)}
                  </span>
                  {memberIsAdmin && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#0F766E] dark:text-teal-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        অ্যাডমিন
                      </span>
                    </>
                  )}
                </p>
                {member.statusText && (
                  <p className="mt-3 text-sm font-medium text-[#2E3A36] dark:text-slate-200">
                    “{member.statusText}”
                  </p>
                )}
                {member.bio && (
                  <p className="mt-3 w-full rounded-xl bg-[#F4F6F4] p-3.5 text-left text-sm leading-relaxed text-[#374642] dark:bg-white/6 dark:text-slate-300">
                    {member.bio}
                  </p>
                )}
                {!member.bio && !member.statusText && (
                  <p className="mt-3 text-sm text-[#5C6B66] dark:text-slate-400">
                    এখনো কোনো পরিচিতি যোগ করা হয়নি।
                  </p>
                )}
              </>
            )}

            {isSelf && (
              <div className="mt-3 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/8 px-4 py-2 text-sm font-semibold text-[#0F766E] transition hover:bg-[#0F766E]/15 dark:border-teal-400/30 dark:bg-teal-400/12 dark:text-teal-300 dark:hover:bg-teal-400/20"
                >
                  <Camera className="h-4 w-4" />
                  গ্যালারি থেকে ছবি দিন
                </button>
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  {(avatarData || avatarUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarData('');
                        setAvatarUrl('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-300 dark:hover:bg-white/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ছবি সরান
                    </button>
                  )}
                  {googlePhotoUrl && avatarUrl !== googlePhotoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarData('');
                        setAvatarUrl(googlePhotoUrl);
                      }}
                      className="rounded-lg px-2.5 py-1 font-medium text-[#0F766E] transition hover:bg-[#0F766E]/10 dark:text-teal-300"
                    >
                      Google ছবি ব্যবহার করুন
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {isSelf && (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300"
                >
                  আপনার নাম (মেসেজের উপরে দেখাবে)
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={VALIDATION.DISPLAY_NAME_MAX}
                  placeholder="যেমন: জারিফ"
                  className="min-h-[44px] w-full rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 text-sm text-[#141C1A] outline-none transition focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-status"
                  className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300"
                >
                  বর্তমান অবস্থা / মুড
                </label>
                <input
                  id="profile-status"
                  type="text"
                  value={statusText}
                  onChange={(e) => setStatusText(e.target.value)}
                  maxLength={VALIDATION.STATUS_TEXT_MAX}
                  placeholder="যেমন: চা খাচ্ছি, আড্ডায় আছি"
                  className="min-h-[44px] w-full rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 text-sm text-[#141C1A] outline-none transition focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-bio"
                  className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300"
                >
                  সংক্ষিপ্ত পরিচিতি
                </label>
                <textarea
                  id="profile-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={VALIDATION.BIO_MAX}
                  rows={2}
                  placeholder="নিজের সম্পর্কে দু-এক লাইন লিখুন..."
                  className="w-full resize-none rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 py-2.5 text-sm text-[#141C1A] outline-none transition focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-[#374642] dark:text-slate-300">
                  অ্যাভাটার রঙ (ছবি না থাকলে)
                </span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAvatarColor(hex)}
                      style={{ backgroundColor: hex }}
                      aria-label={`রঙ ${hex}`}
                      className={`h-8 w-8 rounded-full transition ${
                        avatarColor === hex
                          ? 'ring-2 ring-[#0F766E] ring-offset-2 dark:ring-teal-300 dark:ring-offset-[#161F1D]'
                          : 'hover:scale-105'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {userEmail && (
                <div className="flex items-center justify-between border-t border-[#E5E8E4] pt-3 text-xs text-[#5C6B66] dark:border-white/10 dark:text-slate-400">
                  <span className="truncate">{userEmail}</span>
                  {isAdminViewer && (
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0F766E] dark:text-teal-300">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      অ্যাডমিন
                    </span>
                  )}
                </div>
              )}

              {errorMsg && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-60"
                >
                  {savedToast ? (
                    <>
                      <Check className="h-4 w-4" />
                      সংরক্ষিত হয়েছে
                    </>
                  ) : saving ? (
                    'সংরক্ষণ হচ্ছে...'
                  ) : (
                    'প্রোফাইল সংরক্ষণ করুন'
                  )}
                </button>

                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <LogOut className="h-4 w-4" />
                    লগ আউট করুন
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
