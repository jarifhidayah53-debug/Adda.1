import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { IS_NATIVE_APK } from '../lib/firebase';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'primary';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || IS_NATIVE_APK) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'primary'
      ? 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4DCD7] bg-white px-4 py-2.5 text-sm font-medium text-[#141C1A] transition hover:bg-[#EDF1EE] whitespace-nowrap shrink-0 dark:border-white/15 dark:bg-[#1B2623] dark:text-[#EDF2F0] dark:hover:bg-[#22302C]'
      : variant === 'compact'
        ? 'inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#0F766E] transition hover:bg-[#0F766E]/10 whitespace-nowrap shrink-0 dark:text-teal-300 dark:hover:bg-teal-400/10'
        : 'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/8 px-3.5 py-2 text-sm font-medium text-[#0F766E] transition hover:bg-[#0F766E]/14 whitespace-nowrap dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-400/15';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass} title="অ্যাপ ইনস্টল করুন">
        <Download className="h-4 w-4 shrink-0" />
        <span className={variant === 'compact' ? 'hidden sm:inline' : ''}>
          {variant === 'sidebar' ? 'অ্যাপ ডাউনলোড / ইনস্টল' : 'অ্যাপ ইনস্টল'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="আড্ডা অ্যাপ ইনস্টল নির্দেশিকা"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E5E8E4] bg-white p-6 dark:border-white/10 dark:bg-[#161F1D]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E] dark:bg-teal-400/15 dark:text-teal-300">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#141C1A] dark:text-[#EDF2F0]">
                    আড্ডা অ্যাপ ইনস্টল করুন
                  </h2>
                  <p className="text-xs text-[#5C6B66] dark:text-slate-400">
                    হোম স্ক্রিনে রাখুন, দ্রুত চ্যাট করুন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6B66] hover:bg-[#F1F3F1] dark:text-slate-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2E3A36] dark:text-slate-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">১.</span>
                  <span>
                    Safari ব্রাউজারের নিচের <strong className="inline-flex items-center gap-1 font-semibold"><Share className="h-3.5 w-3.5" /> Share</strong> বাটনে ট্যাপ করুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">২.</span>
                  <span>
                    নিচে স্ক্রল করে <strong className="font-semibold">Add to Home Screen</strong> নির্বাচন করুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">৩.</span>
                  <span>
                    উপরের ডানদিকে <strong className="font-semibold">Add</strong> চাপলেই আড্ডা অ্যাপ হয়ে যাবে।
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2E3A36] dark:text-slate-200">
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">১.</span>
                  <span>
                    Chrome বা Edge ব্রাউজারের অ্যাড্রেস বার অথবা মেনু (<strong className="font-semibold">⋮</strong>) খুলুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">২.</span>
                  <span>
                    <strong className="font-semibold">Install app</strong> অথবা <strong className="font-semibold">Add to Home screen</strong> চাপুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-semibold text-[#0F766E] dark:text-teal-300">৩.</span>
                  <span>
                    ইনস্টল হয়ে গেলে যেকোনো সময় সরাসরি অ্যাপ থেকে মেসেজ ও ভয়েস পাঠাতে পারবেন।
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#115E59]"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};
