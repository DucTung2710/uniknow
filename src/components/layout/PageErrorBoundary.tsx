import React from 'react';

interface PageErrorBoundaryProps {
  children: React.ReactNode;
  onReturnHome: () => void;
}

/** Keep navigation available when a page crashes or its lazy bundle cannot load. */
export class PageErrorBoundary extends React.Component<PageErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <section role="alert" className="mx-auto max-w-lg px-5 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold">Không thể mở trang này</h1>
        <p className="text-sm text-[#57534E] dark:text-[#A1A1AA]">
          Kết nối có thể bị gián đoạn hoặc ứng dụng vừa được cập nhật. Hãy kiểm tra mạng rồi tải lại trang.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="min-h-11 px-4 py-2 rounded-xl bg-[#C2410C] text-white font-semibold">
            Tải lại trang
          </button>
          <button type="button" onClick={this.props.onReturnHome} className="min-h-11 px-4 py-2 rounded-xl border border-[#DFD7C8] dark:border-[#3F3F46] font-semibold">
            Về trang chủ
          </button>
        </div>
      </section>
    );
  }
}
