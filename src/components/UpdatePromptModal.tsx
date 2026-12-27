import React from 'react';
import { Download, ShieldCheck, RefreshCw } from 'lucide-react';
import type { AppRelease } from '../lib/types';
import { APP_VERSION_NAME, toBengaliNumber } from '../lib/constants';

interface UpdatePromptModalProps {
  release: AppRelease;
  isAdmin: boolean;
  onDismiss: () => void;
}

export const UpdatePromptModal: React.FC<UpdatePromptModalProps> = ({
  release,
  isAdmin,
  onDismiss,
}) => {
  const canDismiss = !release.forceUpdate || isAdmin;
  const hasValidUrl = release.downloadUrl.startsWith('https://');

  const handleUpdateClick = () => {
    if (!hasValidUrl) return;
    const link = document.createElement('a');
    link.href = release.downloadUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="নতুন আপডেট পাওয়া গেছে"
    >
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-[#E5E8E4] bg-white shadow-2xl dark:border-white/10 dark:bg-[#161F1D]">
        <div className="bg-[#0F766E] px-6 py-6 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20">
            <RefreshCw className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-xl font-bold tracking-tight">
            নতুন আপডেট এসেছে!
          </h2>
          <p className="mt-1 text-sm text-white/85 tabular-nums">
            বর্তমান v{toBengaliNumber(APP_VERSION_NAME)} → নতুন v{toBengaliNumber(release.latestVersionName)}
          </p>
        </div>

        <div className="space-y-4 p-5">
          {release.releaseNotes.trim() && (
            <div className="rounded-2xl bg-[#F4F6F4] p-3.5 text-sm leading-relaxed text-[#2E3A36] dark:bg-white/6 dark:text-slate-200">
              <p className="mb-1 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                এই আপডেটে যা নতুন:
              </p>
              <p className="whitespace-pre-line">{release.releaseNotes.trim()}</p>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#0F766E]/20 bg-[#0F766E]/6 p-3 text-xs leading-relaxed text-[#1E3B37] dark:border-teal-400/20 dark:bg-teal-400/10 dark:text-teal-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
            <span>
              আপডেট ইনস্টল করলেও আপনার আগের সব চ্যাট, ছবি, ভিডিও, ভয়েস ও প্রোফাইল সম্পূর্ণ একই থাকবে।
            </span>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            {hasValidUrl ? (
              <button
                type="button"
                onClick={handleUpdateClick}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-base font-semibold text-white transition hover:bg-[#115E59] active:scale-[0.99]"
              >
                <Download className="h-5 w-5" />
                <span>এখনই আপডেট করুন</span>
              </button>
            ) : (
              <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-center text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                নতুন APK ফাইলটি অ্যাডমিনের কাছ থেকে নিয়ে সরাসরি ইনস্টল করুন।
              </p>
            )}

            {canDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 py-2 text-sm font-medium text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-300 dark:hover:bg-white/10"
              >
                {release.forceUpdate && isAdmin ? 'অ্যাডমিন হিসেবে বন্ধ করুন' : 'পরে করব'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
