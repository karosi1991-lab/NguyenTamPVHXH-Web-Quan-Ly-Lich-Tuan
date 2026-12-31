import { CalendarRange, Check, Info, Loader2, PencilLine, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { WeekInfo } from '../types/schedule';

interface RenameWeekModalProps {
  isOpen: boolean;
  currentSheetName: string;
  existingWeeks: WeekInfo[];
  onClose: () => void;
  onRenameWeek: (params: {
    oldSheetName: string;
    newSheetName: string;
    startDate?: string;
    endDate?: string;
  }) => Promise<void>;
}

const SYSTEM_SHEET_NAMES = new Set([
  'thong_ke_bieu_do',
  'cau_hinh_web',
  'mau_tuan',
]);

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatDayMonth(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  return `${m[3]}/${m[2]}`;
}

function parseDatesFromSheetName(sheetName: string): { startDate: string; endDate: string } {
  const year = new Date().getFullYear();
  const full = sheetName.match(
    /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?\s*(?:-|–|—)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/,
  );
  if (full) {
    const sD = Number(full[1]);
    const sM = Number(full[2]);
    const sY = full[3] ? Number(full[3]) : full[6] ? Number(full[6]) : year;
    const eD = Number(full[4]);
    const eM = Number(full[5]);
    const eY = full[6] ? Number(full[6]) : eM < sM ? sY + 1 : sY;
    return {
      startDate: `${sY}-${pad2(sM)}-${pad2(sD)}`,
      endDate: `${eY}-${pad2(eM)}-${pad2(eD)}`,
    };
  }
  const short = sheetName.match(
    /(\d{1,2})\s*(?:-|–|—)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/,
  );
  if (short) {
    const sD = Number(short[1]);
    const eD = Number(short[2]);
    const eM = Number(short[3]);
    const sM = sD > eD ? (eM === 1 ? 12 : eM - 1) : eM;
    const eY = short[4] ? Number(short[4]) : year;
    const sY = sM > eM ? eY - 1 : eY;
    return {
      startDate: `${sY}-${pad2(sM)}-${pad2(sD)}`,
      endDate: `${eY}-${pad2(eM)}-${pad2(eD)}`,
    };
  }
  return { startDate: '', endDate: '' };
}

export function RenameWeekModal({
  isOpen,
  currentSheetName,
  existingWeeks,
  onClose,
  onRenameWeek,
}: RenameWeekModalProps) {
  const [newSheetName, setNewSheetName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setNewSheetName(currentSheetName);
    const parsed = parseDatesFromSheetName(currentSheetName);
    setStartDate(parsed.startDate);
    setEndDate(parsed.endDate);
    setErrorMsg('');
  }, [isOpen, currentSheetName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting, onClose]);

  const trimmedNewName = newSheetName.trim();
  const isSourceSystem = SYSTEM_SHEET_NAMES.has(currentSheetName.trim().toLowerCase());
  const isTargetSystem = SYSTEM_SHEET_NAMES.has(trimmedNewName.toLowerCase());

  const isDuplicate = useMemo(() => {
    if (!trimmedNewName) return false;
    const lower = trimmedNewName.toLowerCase();
    if (lower === currentSheetName.trim().toLowerCase()) return false;
    return existingWeeks.some((w) => w.name.trim().toLowerCase() === lower);
  }, [trimmedNewName, currentSheetName, existingWeeks]);

  const dateInvalid = Boolean(startDate && endDate && endDate < startDate);

  if (!isOpen) return null;

  const applyDatesToName = () => {
    if (!startDate || !endDate || dateInvalid) return;
    const rangeStr = `${formatDayMonth(startDate)}-${formatDayMonth(endDate)}`;
    setNewSheetName((prev) => {
      const base = prev.trim();
      if (!base) return `Tuần: ${rangeStr}`;
      if (/\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*20\d{2})?\s*(?:-|–|—)\s*\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*20\d{2})?/.test(base)) {
        return base.replace(
          /\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*20\d{2})?\s*(?:-|–|—)\s*\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*20\d{2})?/,
          rangeStr,
        );
      }
      if (/\d{1,2}\s*(?:-|–|—)\s*\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*20\d{2})?/.test(base)) {
        return base.replace(
          /\d{1,2}\s*(?:-|–|—)\s*\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*20\d{2})?/,
          rangeStr,
        );
      }
      return `${base}: ${rangeStr}`;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSourceSystem) {
      setErrorMsg('Không được phép đổi tên sheet hệ thống.');
      return;
    }
    if (!trimmedNewName || trimmedNewName.length < 3 || trimmedNewName.length > 100) {
      setErrorMsg('Tên tuần mới phải từ 3 đến 100 ký tự.');
      return;
    }
    if (/[\r\n\t\x00-\x1f\\*?\[\]]/.test(trimmedNewName)) {
      setErrorMsg('Tên tuần mới không được chứa ký tự đặc biệt \\ * ? [ ].');
      return;
    }
    if (isTargetSystem) {
      setErrorMsg('Tên tuần mới không được trùng với tên sheet hệ thống.');
      return;
    }
    if (isDuplicate) {
      setErrorMsg(`Tuần "${trimmedNewName}" đã tồn tại trên Google Sheet.`);
      return;
    }
    if (dateInvalid) {
      setErrorMsg('Ngày kết thúc không được trước ngày bắt đầu.');
      return;
    }

    setSubmitting(true);
    try {
      await onRenameWeek({
        oldSheetName: currentSheetName,
        newSheetName: trimmedNewName,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể đổi tên tuần.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-week-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !submitting && onClose()}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="modal-glow relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-xl border border-[#C3D5E3] overflow-hidden"
        >
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F4C5C] text-white">
                <PencilLine className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 id="rename-week-title" className="text-base font-bold text-[#0F172A]">
                  Sửa tên tuần công tác
                </h2>
                <p className="text-xs text-[#0F766E] font-semibold truncate" title={currentSheetName}>
                  {currentSheetName}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              aria-label="Đóng hộp thoại sửa tên tuần"
              className="btn-glow-neutral rounded-full border border-transparent p-1.5 text-slate-500 hover:bg-white hover:text-[#0F4C5C]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="rename-week-input"
                className="block text-xs font-semibold text-[#334155]"
              >
                Tên tuần mới <span className="text-rose-500">*</span>
              </label>
              <input
                id="rename-week-input"
                type="text"
                maxLength={100}
                required
                value={newSheetName}
                onChange={(e) => setNewSheetName(e.target.value)}
                disabled={submitting || isSourceSystem}
                placeholder="VD: Tuần 5 tháng 12: 28/12-01/01"
                className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-semibold text-[#0F172A]"
              />
              {isDuplicate && (
                <p className="text-xs font-medium text-rose-600">
                  Tên tuần này đã tồn tại trên Google Sheet.
                </p>
              )}
              {isTargetSystem && (
                <p className="text-xs font-medium text-rose-600">
                  Không thể đặt trùng tên sheet hệ thống.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                  <CalendarRange className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                  <span>Cập nhật lại khoảng ngày (tùy chọn)</span>
                </div>
                <button
                  type="button"
                  disabled={submitting || !startDate || !endDate || dateInvalid}
                  onClick={applyDatesToName}
                  className="btn-glow-neutral rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F4C5C] disabled:opacity-50"
                >
                  Đồng bộ ngày vào tên
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="rename-week-start"
                    className="block text-[11px] font-medium text-slate-600"
                  >
                    Ngày bắt đầu
                  </label>
                  <input
                    id="rename-week-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    disabled={submitting || isSourceSystem}
                    className="field-glow h-9.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rename-week-end"
                    className="block text-[11px] font-medium text-slate-600"
                  >
                    Ngày kết thúc
                  </label>
                  <input
                    id="rename-week-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    disabled={submitting || isSourceSystem}
                    className="field-glow h-9.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] tabular-nums"
                  />
                </div>
              </div>

              {dateInvalid && (
                <p className="text-xs font-medium text-rose-600">
                  Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.
                </p>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#B8D4DE] bg-[#EEF6F8] px-3.5 py-2.5 text-xs text-[#0F4C5C] leading-relaxed">
              <Info className="h-4 w-4 shrink-0 text-[#0D9488] mt-0.5" aria-hidden="true" />
              <span>
                Sau khi lưu, Google Apps Script sẽ đổi tên tab tuần và cập nhật lại tiêu đề/ngày tháng tương ứng, đồng thời giữ nguyên toàn bộ dữ liệu lịch công tác đã nhập.
              </span>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="btn-glow-neutral inline-flex h-9.5 items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={
                  submitting ||
                  isSourceSystem ||
                  isTargetSystem ||
                  isDuplicate ||
                  dateInvalid ||
                  !trimmedNewName
                }
                className="btn-glow-primary inline-flex h-9.5 items-center gap-2 rounded-xl bg-[#0F4C5C] px-5 text-xs font-semibold text-white hover:bg-[#115E59] shadow-xs disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{submitting ? 'Đang cập nhật...' : 'Xác nhận đổi tên'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
