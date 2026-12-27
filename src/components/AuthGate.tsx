import React, { useState } from 'react';
import { Mic, Users, ShieldCheck, MessageSquare, ArrowRight } from 'lucide-react';
import { VALIDATION, GUEST_NAME_STORAGE_KEY } from '../lib/constants';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onGuestSignIn: (displayName: string) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignInRedirect?: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onGuestSignIn,
  onSignIn,
  onSignInRedirect,
  loading,
  error,
}) => {
  const [guestName, setGuestName] = useState(() => {
    try {
      return window.localStorage.getItem(GUEST_NAME_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [nameError, setNameError] = useState<string | null>(null);

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = guestName.trim();
    if (!cleaned) {
      setNameError('আড্ডায় যোগ দিতে আপনার নাম লিখুন।');
      return;
    }
    setNameError(null);
    await onGuestSignIn(cleaned.slice(0, VALIDATION.DISPLAY_NAME_MAX));
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F7F5] text-[#141C1A] dark:bg-[#0E1413] dark:text-[#EDF2F0]">
      <div className="mx-auto grid min-h-[100dvh] max-w-6xl grid-cols-1 items-center gap-8 px-5 py-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
        {/* Left column: Instant name-only entry & optional Google sign-in */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/adda_app_icon_1798395341624.jpg"
              alt="আড্ডা লোগো"
              className="h-12 w-12 rounded-2xl object-cover shadow-sm"
            />
            <span className="text-3xl font-bold tracking-tight text-[#0F766E] dark:text-teal-300">
              আড্ডা
            </span>
          </div>

          <h1 className="mt-6 max-w-xl text-3xl leading-[1.2] font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
            বন্ধুদের সাথে এক জায়গায় কথা, হাসি আর ভয়েস আড্ডা
          </h1>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-[#5C6B66] dark:text-slate-300">
            কোনো পাসওয়ার্ড লাগবে না — শুধু আপনার নাম লিখেই সরাসরি আড্ডায় যোগ দিন।
            কে কে অনলাইনে আছেন দেখুন, ছবি-ভিডিও-ভয়েস পাঠান, আর নিজের প্রোফাইল সাজান।
          </p>

          {/* Primary: Passwordless instant name-only entry */}
          <form onSubmit={(e) => void handleGuestSubmit(e)} className="mt-7 max-w-md space-y-3">
            <div>
              <label
                htmlFor="adda-guest-name"
                className="mb-1.5 block text-sm font-semibold text-[#141C1A] dark:text-[#EDF2F0]"
              >
                আপনার নাম
              </label>
              <input
                id="adda-guest-name"
                type="text"
                value={guestName}
                onChange={(e) => {
                  setGuestName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                maxLength={VALIDATION.DISPLAY_NAME_MAX}
                autoComplete="name"
                placeholder="যেমন: জারিফ, রাফি, তানিয়া..."
                disabled={loading}
                className="min-h-[48px] w-full rounded-xl border border-[#CED6D1] bg-white px-4 text-base text-[#141C1A] shadow-xs outline-none transition placeholder:text-[#8C9B96] focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60 dark:border-white/15 dark:bg-[#17211F] dark:text-[#EDF2F0] dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
              {nameError && (
                <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#115E59] active:scale-[0.99] disabled:opacity-60 whitespace-nowrap"
              >
                <span>{loading ? 'প্রবেশ করা হচ্ছে...' : 'আড্ডায় প্রবেশ করুন'}</span>
                {!loading && <ArrowRight className="h-4 w-4 shrink-0" />}
              </button>

              <PWAInstallButton variant="primary" />
            </div>
          </form>

          {/* Secondary: Optional Google login (for admin / verified account) */}
          <div className="mt-5 flex max-w-md items-center gap-3 text-xs text-[#6B7A75] dark:text-slate-400">
            <span className="h-px flex-1 bg-[#DCE2DE] dark:bg-white/10" />
            <span>অথবা অ্যাডমিন / Google অ্যাকাউন্ট</span>
            <span className="h-px flex-1 bg-[#DCE2DE] dark:bg-white/10" />
          </div>

          <div className="mt-3 max-w-md">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={loading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#D4DCD7] bg-white px-4 py-2.5 text-sm font-semibold text-[#141C1A] transition hover:bg-[#F2F5F3] active:scale-[0.99] disabled:opacity-60 dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:hover:bg-white/10"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.36-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5 0-.62-.06-1.22-.16-1.8z"
                />
                <path
                  fill="#34A853"
                  d="M12.17 21c2.76 0 5.08-.91 6.77-2.48l-3.3-2.56c-.92.62-2.09.99-3.47.99-2.67 0-4.93-1.8-5.74-4.23H3.02v2.64C4.7 18.71 8.16 21 12.17 21z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.43 12.72a5.88 5.88 0 0 1 0-3.75V6.33H3.02a9.9 9.9 0 0 0 0 9.03l3.41-2.64z"
                />
                <path
                  fill="#EA4335"
                  d="M12.17 5.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.24 1.99 14.93 1 12.17 1 8.16 1 4.7 3.29 3.02 6.33l3.41 2.64c.81-2.43 3.07-3.92 5.74-3.92z"
                />
              </svg>
              <span>Google দিয়ে লগইন করুন</span>
            </button>
          </div>

          {error && (
            <div className="mt-3 max-w-md space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10" role="alert">
              <p className="text-xs font-medium leading-relaxed text-red-700 dark:text-red-300">
                {error}
              </p>
              {onSignInRedirect && (
                <button
                  type="button"
                  onClick={() => void onSignInRedirect()}
                  disabled={loading}
                  className="text-xs font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59] dark:text-teal-300"
                >
                  বিকল্প উপায়ে Google দিয়ে সাইন ইন করুন
                </button>
              )}
            </div>
          )}

          <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#E5E8E4] pt-6 text-sm dark:border-white/10">
            <div className="flex items-center gap-2.5 text-[#374642] dark:text-slate-300">
              <MessageSquare className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
              <span>নামের সাথে গ্রুপ চ্যাট</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#374642] dark:text-slate-300">
              <Mic className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
              <span>ভয়েস মেসেজ পাঠানো ও শোনা</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#374642] dark:text-slate-300">
              <Users className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
              <span>কে অনলাইনে আছেন সরাসরি দেখুন</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#374642] dark:text-slate-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
              <span>অ্যাডমিন-নিয়ন্ত্রিত ডিলিট</span>
            </div>
          </div>
        </div>

        {/* Right column: Editorial rooftop cafe hero image */}
        <div className="lg:col-span-6">
          <div className="relative overflow-hidden rounded-3xl bg-[#102422] aspect-[4/3]">
            <img
              src="/src/assets/images/adda_welcome_hero_1798395344433.jpg"
              alt="সন্ধ্যার চায়ের টেবিলে বন্ধুদের আড্ডা"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <div className="absolute right-0 bottom-0 left-0 p-6 text-white">
              <p className="text-lg font-semibold leading-snug">
                যেকোনো সময়, যেকোনো জায়গা থেকে বন্ধুদের সাথে আড্ডা দিন।
              </p>
              <p className="mt-1 text-sm text-white/80">
                টেক্সট মেসেজ · ভয়েস নোট · ছবি ও ভিডিও
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
