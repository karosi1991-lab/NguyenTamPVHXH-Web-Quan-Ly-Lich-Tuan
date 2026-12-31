import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { GasApiError } from '../services/gasApi';

interface ErrorBannerProps {
  error: Error | GasApiError;
  onRetry: () => void;
}

export function ErrorBanner({ error, onRetry }: ErrorBannerProps) {
  const isAuthError = 'code' in error && error.code === 'AUTH_REQUIRED';

  return (
    <div
      role="alert"
      className="gov-card border-rose-200 p-6 sm:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 border border-rose-200">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex-1 space-y-2">
          <h2 className="text-base font-bold text-slate-900">
            Không thể tải dữ liệu từ Google Sheet
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">{error.message}</p>
          {isAuthError && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">
                Hướng dẫn kiểm tra cấu hình Google Apps Script:
              </p>
              <p>
                1. Mở trình chỉnh sửa Apps Script chứa file Google Sheet lịch tuần.
              </p>
              <p>
                2. Chọn <strong>Triển khai &rarr; Quản lý các bản triển khai</strong>, đảm bảo mục{' '}
                <strong>Người có quyền truy cập</strong> đang đặt là{' '}
                <strong>Bất kỳ ai (Anyone)</strong>.
              </p>
            </div>
          )}
          <div className="pt-2">
            <button
              type="button"
              onClick={onRetry}
              className="btn-glow-primary inline-flex h-9.5 items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 text-sm font-semibold text-white shadow-xs hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] focus-visible:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Thử kết nối lại
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
