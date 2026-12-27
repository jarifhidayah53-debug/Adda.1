import React from 'react';
import { Mic, Users, ShieldCheck, MessageSquare } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onSignIn, loading, error }) => {
  return (
    <div className="min-h-[100dvh] bg-[#F6F7F5] text-[#141C1A] dark:bg-[#0E1413] dark:text-[#EDF2F0]">
      <div className="mx-auto grid min-h-[100dvh] max-w-6xl grid-cols-1 items-center gap-8 px-5 py-8 lg:grid-cols-12 lg:gap-12 lg:px-10">
        {/* Left column: Editorial intro & Google sign in */}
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
            অ্যাপটি ইনস্টল করে বা ব্রাউজারেই যোগ দিন। কে কে এখন অনলাইনে আছেন তা সরাসরি দেখুন,
            নিজের নাম ও ছবি দিয়ে প্রোফাইল সাজান, আর মুহূর্তেই মেসেজ ও ভয়েস পাঠান।
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="inline-flex min-h-[48px] items-center justify-center gap-3 rounded-xl bg-[#0F766E] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#115E59] active:scale-[0.99] disabled:opacity-60 whitespace-nowrap"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.36-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5 0-.62-.06-1.22-.16-1.8z"
                />
                <path
                  fill="#E2F4F1"
                  d="M12.17 21c2.76 0 5.08-.91 6.77-2.48l-3.3-2.56c-.92.62-2.09.99-3.47.99-2.67 0-4.93-1.8-5.74-4.23H3.02v2.64C4.7 18.71 8.16 21 12.17 21z"
                />
                <path
                  fill="#CCFBF1"
                  d="M6.43 12.72a5.88 5.88 0 0 1 0-3.75V6.33H3.02a9.9 9.9 0 0 0 0 9.03l3.41-2.64z"
                />
                <path
                  fill="#FFFFFF"
                  d="M12.17 5.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.24 1.99 14.93 1 12.17 1 8.16 1 4.7 3.29 3.02 6.33l3.41 2.64c.81-2.43 3.07-3.92 5.74-3.92z"
                />
              </svg>
              <span>{loading ? 'প্রবেশ করা হচ্ছে...' : 'Google দিয়ে আড্ডায় যোগ দিন'}</span>
            </button>

            <PWAInstallButton variant="primary" />
          </div>

          {error && (
            <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="mt-9 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#E5E8E4] pt-6 text-sm dark:border-white/10">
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
                টেক্সট মেসেজ · ভয়েস নোট · লাইভ উপস্থিতি
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
