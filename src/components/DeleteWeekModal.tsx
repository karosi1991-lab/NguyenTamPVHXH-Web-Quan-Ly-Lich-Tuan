import { AlertTriangle, Loader2, ShieldAlert, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';

interface DeleteWeekModalProps {
  isOpen: boolean;
  sheetName: string;
  onClose: () => void;
  onDeleteWeek: (sheetName: string) => Promise<void>;
}

const SYSTEM_SHEET_NAMES = new Set([
  'thong_ke_bieu_do',
  'cau_hinh_web',
  'mau_tuan',
]);

export function DeleteWeekModal({
  isOpen,
  sheetName,
  onClose,
  onDeleteWeek,
}: DeleteWeekModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setConfirmText('');
    setErrorMsg('');
  }, [isOpen, sheetName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const isSystemSheet = SYSTEM_SHEET_NAMES.has(sheetName.trim().toLowerCase());
  const matchesName = confirmText.trim() === sheetName.trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSystemSheet) {
      setErrorMsg(`Không được phép xóa sheet hệ thống "${sheetName}".`);
      return;
    }
    if (!matchesName) {
      setErrorMsg('Vui lòng gõ chính xác tên tuần đang chọn để xác nhận xóa.');
      return;
    }

    setSubmitting(true);
    try {
      await onDeleteWeek(sheetName);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xóa tuần trên Google Sheet.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-week-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !submitting && onClose()}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="modal-glow relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-xl border border-rose-300 overflow-hidden"
        >
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 id="delete-week-title" className="text-base font-bold text-rose-900">
                  Xóa vĩnh viễn tuần công tác
                </h2>
                <p className="text-xs font-semibold text-rose-700 truncate" title={sheetName}>
                  {sheetName}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              aria-label="Đóng hộp thoại xóa tuần"
              className="btn-glow-neutral rounded-full border border-transparent p-1.5 text-rose-500 hover:bg-white hover:text-rose-700"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {isSystemSheet ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 leading-relaxed">
                <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-bold text-sm mb-1">Sheet hệ thống được bảo vệ</div>
                  <p>
                    Tab <strong>&ldquo;{sheetName}&rdquo;</strong> là sheet hệ thống (
                    <code>Thong_Ke_Bieu_Do</code>, <code>Cau_Hinh_Web</code>, <code>Mau_Tuan</code>
                    ) nên không được phép xóa để đảm bảo an toàn dữ liệu toàn ứng dụng.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs leading-relaxed text-rose-900">
                  <p className="font-semibold text-rose-800 mb-1">
                    Cảnh báo thao tác không thể hoàn tác!
                  </p>
                  <p>
                    Xác nhận xóa sẽ <strong>xóa vĩnh viễn tab tuần &ldquo;{sheetName}&rdquo;</strong>{' '}
                    cùng toàn bộ lịch công tác đã nhập của tất cả cán bộ trong tuần này trên Google Sheet.
                  </p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-300 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="delete-week-confirm"
                    className="block text-xs font-semibold text-[#334155]"
                  >
                    Gõ lại chính xác tên tuần bên dưới để xác nhận xóa:
                  </label>
                  <div className="rounded-lg bg-slate-100 border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#0F4C5C] select-all break-words">
                    {sheetName}
                  </div>
                  <input
                    id="delete-week-confirm"
                    type="text"
                    autoComplete="off"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    disabled={submitting}
                    placeholder="Nhập lại chính xác tên tuần..."
                    className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A]"
                  />
                </div>
              </>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="btn-glow-neutral inline-flex h-9.5 items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Hủy
              </button>
              {!isSystemSheet && (
                <button
                  type="submit"
                  disabled={submitting || !matchesName}
                  className="btn-glow-rose inline-flex h-9.5 items-center gap-2 rounded-xl border border-rose-600 bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-700 shadow-xs disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{submitting ? 'Đang xóa tuần...' : 'Xác nhận xóa vĩnh viễn'}</span>
                </button>
              )}
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
