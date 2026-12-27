import React, { useState } from 'react';
import { X, UploadCloud, ShieldCheck, Check } from 'lucide-react';
import type { AppRelease } from '../lib/types';
import { APP_VERSION_CODE, APP_VERSION_NAME, VALIDATION, toBengaliNumber } from '../lib/constants';

interface UpdateManagerModalProps {
  currentRelease: AppRelease | null;
  onClose: () => void;
  onPublish: (payload: {
    latestVersionCode: number;
    latestVersionName: string;
    downloadUrl: string;
    releaseNotes: string;
    forceUpdate: boolean;
  }) => Promise<void>;
}

export const UpdateManagerModal: React.FC<UpdateManagerModalProps> = ({
  currentRelease,
  onClose,
  onPublish,
}) => {
  const defaultNextCode = Math.max(APP_VERSION_CODE, currentRelease?.latestVersionCode ?? APP_VERSION_CODE) + 1;
  const [versionCode, setVersionCode] = useState(String(defaultNextCode));
  const [versionName, setVersionName] = useState(
    currentRelease?.latestVersionName && currentRelease.latestVersionCode > APP_VERSION_CODE
      ? currentRelease.latestVersionName
      : '2.1.0',
  );
  const [downloadUrl, setDownloadUrl] = useState(currentRelease?.downloadUrl ?? '');
  const [releaseNotes, setReleaseNotes] = useState(currentRelease?.releaseNotes ?? '');
  const [forceUpdate, setForceUpdate] = useState(currentRelease?.forceUpdate ?? true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCode = Number.parseInt(versionCode.trim(), 10);
    if (!Number.isInteger(parsedCode) || parsedCode < 1 || parsedCode > 100000) {
      setErrorMsg('সঠিক ভার্সন কোড দিন (যেমন: 12)।');
      return;
    }
    const cleanName = versionName.trim();
    if (!cleanName || cleanName.length > VALIDATION.RELEASE_VERSION_NAME_MAX) {
      setErrorMsg('ভার্সনের নাম লিখুন (যেমন: 2.1.0)।');
      return;
    }
    const cleanUrl = downloadUrl.trim();
    if (cleanUrl && !cleanUrl.startsWith('https://')) {
      setErrorMsg('ডাউনলোড লিংকটি অবশ্যই https:// দিয়ে শুরু হতে হবে।');
      return;
    }
    if (cleanUrl.length > VALIDATION.RELEASE_URL_MAX) {
      setErrorMsg('ডাউনলোড লিংকটি অনেক বড়। ছোট লিংক ব্যবহার করুন।');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onPublish({
        latestVersionCode: parsedCode,
        latestVersionName: cleanName,
        downloadUrl: cleanUrl,
        releaseNotes: releaseNotes.trim().slice(0, VALIDATION.RELEASE_NOTES_MAX),
        forceUpdate,
      });
      setSaved(true);
      window.setTimeout(() => {
        setSaved(false);
        onClose();
      }, 700);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'আপডেট প্রকাশ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  const handleClearNotice = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await onPublish({
        latestVersionCode: APP_VERSION_CODE,
        latestVersionName: APP_VERSION_NAME,
        downloadUrl: '',
        releaseNotes: '',
        forceUpdate: false,
      });
      setSaved(true);
      window.setTimeout(() => {
        setSaved(false);
        onClose();
      }, 650);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'নোটিশ বন্ধ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="অ্যাপ আপডেট প্রকাশ করুন"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#E5E8E4] bg-white sm:rounded-2xl dark:border-white/10 dark:bg-[#161F1D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E8E4] px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <UploadCloud className="h-5 w-5 text-[#0F766E] dark:text-teal-300" />
            <h2 className="text-base font-bold text-[#141C1A] dark:text-[#EDF2F0]">
              অ্যাপ আপডেট প্রকাশ করুন
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#5C6B66] transition hover:bg-[#F1F4F2] dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="adda-scroll max-h-[82dvh] space-y-4 overflow-y-auto p-5 pb-safe">
          <div className="rounded-xl bg-[#F4F6F4] px-3.5 py-2.5 text-xs text-[#374642] dark:bg-white/6 dark:text-slate-300">
            <p className="tabular-nums">
              এই অ্যাপের বর্তমান ভার্সন: <strong>v{toBengaliNumber(APP_VERSION_NAME)}</strong> (কোড {toBengaliNumber(APP_VERSION_CODE)})
            </p>
            {currentRelease && (
              <p className="mt-1 tabular-nums text-[#0F766E] dark:text-teal-300">
                সর্বশেষ ঘোষিত আপডেট: v{toBengaliNumber(currentRelease.latestVersionName)} (কোড {toBengaliNumber(currentRelease.latestVersionCode)})
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="upd-code" className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300">
                নতুন ভার্সন কোড
              </label>
              <input
                id="upd-code"
                type="number"
                min={1}
                max={100000}
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 text-sm text-[#141C1A] outline-none focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
              />
            </div>

            <div>
              <label htmlFor="upd-name" className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300">
                ভার্সনের নাম
              </label>
              <input
                id="upd-name"
                type="text"
                maxLength={VALIDATION.RELEASE_VERSION_NAME_MAX}
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="2.1.0"
                className="min-h-[44px] w-full rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 text-sm text-[#141C1A] outline-none focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="upd-url" className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300">
              নতুন APK ডাউনলোড লিংক (https://)
            </label>
            <input
              id="upd-url"
              type="url"
              maxLength={VALIDATION.RELEASE_URL_MAX}
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="https://drive.google.com/... বা GitHub APK লিংক"
              className="min-h-[44px] w-full rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 text-sm text-[#141C1A] outline-none focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label htmlFor="upd-notes" className="mb-1.5 block text-xs font-semibold text-[#374642] dark:text-slate-300">
              নতুন কী যোগ হয়েছে (ঐচ্ছিক)
            </label>
            <textarea
              id="upd-notes"
              rows={3}
              maxLength={VALIDATION.RELEASE_NOTES_MAX}
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="যেমন: নতুন স্টিকার ও দ্রুত চ্যাট লোডিং যোগ করা হয়েছে।"
              className="w-full resize-none rounded-xl border border-[#D9DFDA] bg-[#F9FAF8] px-3.5 py-2.5 text-sm text-[#141C1A] outline-none focus:border-[#0F766E] focus:bg-white dark:border-white/15 dark:bg-white/5 dark:text-[#EDF2F0] dark:focus:border-teal-400"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E5E8E4] p-3 dark:border-white/10">
            <input
              type="checkbox"
              checked={forceUpdate}
              onChange={(e) => setForceUpdate(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#0F766E]"
            />
            <span className="text-xs leading-relaxed text-[#2E3A36] dark:text-slate-200">
              <strong>বাধ্যতামূলক আপডেট (Force Update)</strong> — এটি চালু থাকলে পুরনো ভার্সনের সবার ফোনে অ্যাপ খোলার সাথে সাথে আপডেট চাইবে।
            </span>
          </label>

          <div className="flex items-start gap-2 rounded-xl bg-[#0F766E]/8 p-3 text-xs leading-relaxed text-[#1E3B37] dark:bg-teal-400/10 dark:text-teal-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E] dark:text-teal-300" />
            <span>
              সবার ফোনে আপডেট দেওয়ার পরও আগের সব চ্যাট, ভয়েস ও প্রোফাইল একই থাকবে।
            </span>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-60"
          >
            {saved ? (
              <>
                <Check className="h-4 w-4" />
                <span>সবার ফোনে আপডেট পাঠানো হয়েছে</span>
              </>
            ) : saving ? (
              'প্রকাশ হচ্ছে...'
            ) : (
              'আপডেট নোটিশ সবার ফোনে পাঠান'
            )}
          </button>

          {currentRelease && currentRelease.latestVersionCode > APP_VERSION_CODE && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleClearNotice()}
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#D4DCD7] px-4 py-2 text-xs font-medium text-[#5C6B66] transition hover:bg-[#F1F4F2] disabled:opacity-60 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
            >
              চলমান আপডেট নোটিশ বন্ধ করুন (রিসেট)
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
