import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'কিছু একটা সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
    if (error?.message?.includes('Quota exceeded')) {
      message = 'আজকের ডেটাবেস কোটা শেষ হয়েছে। আগামীকাল আবার চালু হবে।';
    } else if (error?.message?.includes('insufficient permissions')) {
      message = 'এই কাজটির জন্য আপনার অনুমতি নেই। অনুগ্রহ করে আবার সাইন ইন করুন।';
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#F6F7F5] p-6 text-[#141C1A] dark:bg-[#0E1413] dark:text-[#EDF2F0]">
          <div className="w-full max-w-sm rounded-2xl border border-[#E5E8E4] bg-white p-6 text-center dark:border-white/10 dark:bg-[#161F1D]">
            <h1 className="text-xl font-bold">আড্ডা</h1>
            <p className="mt-2 text-sm text-[#5C6B66] dark:text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#115E59]"
            >
              <RotateCcw className="h-4 w-4" />
              রিলোড করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
