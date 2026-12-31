import { CalendarPlus, Check, Info, Loader2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { WeekInfo } from '../types/schedule';

interface CreateWeekModalProps {
  isOpen: boolean;
  existingWeeks: WeekInfo[];
  onClose: () => void;
  onCreateWeek: (params: {
    sheetName: string;
    weekNumber?: number;
    monthLabel?: string;
    startDate?: string;
    endDate?: string;
  }) => Promise<void>;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toIsoDate(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function addDaysIso(iso: string, days: number): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return toIsoDate(d);
}

function formatDayMonth(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  return `${m[3]}/${m[2]}`;
}

function getSuggestedDefaults(existingWeeks: WeekInfo[]): {
  weekNumber: string;
  monthLabel: string;
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const baseYear = now.getFullYear();

  // Default to upcoming Monday of next/current week
  const utcToday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayOfWeek = utcToday.getUTCDay(); // 0=Sun..6=Sat
  const daysUntilNextMon = dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? 0 : 8 - dayOfWeek;
  let startDate = toIsoDate(
    new Date(utcToday.getTime() + daysUntilNextMon * 86400000),
  );
  let endDate = addDaysIso(startDate, 4);
  let weekNumber = '1';
  let monthLabel = `tháng ${Number(startDate.slice(5, 7))}`;

  // Inspect existing week names to suggest the next sequential week
  let bestEndMs = -1;
  let matchedWeekNum: number | null = null;
  let matchedMonthLabel = '';

  for (const w of existingWeeks) {
    const name = w.name.trim();
    const weekMatch = name.match(/tuần\s*(\d+)/i);
    const monthMatch = name.match(/(tháng\s*\d{1,2}(?:\/\d{4})?)/i);
    const fullRange = name.match(
      /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?\s*(?:-|–|—)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(20\d{2}))?/,
    );

    if (fullRange) {
      const sMonth = Number(fullRange[2]);
      const eDay = Number(fullRange[4]);
      const eMonth = Number(fullRange[5]);
      const explicitYear = fullRange[6]
        ? Number(fullRange[6])
        : fullRange[3]
          ? Number(fullRange[3])
          : baseYear;
      const eYear = eMonth < sMonth && !fullRange[6] ? explicitYear + 1 : explicitYear;
      const endDt = new Date(Date.UTC(eYear, eMonth - 1, eDay));
      if (!Number.isNaN(endDt.getTime()) && endDt.getTime() > bestEndMs) {
        bestEndMs = endDt.getTime();
        // Next Monday after Friday/weekend
        const eDow = endDt.getUTCDay();
        const jump = eDow === 5 ? 3 : eDow === 6 ? 2 : eDow === 0 ? 1 : 3;
        const nextStart = new Date(endDt.getTime() + jump * 86400000);
        startDate = toIsoDate(nextStart);
        endDate = addDaysIso(startDate, 4);
        matchedWeekNum = weekMatch ? Number(weekMatch[1]) + 1 : null;
        matchedMonthLabel = monthMatch ? monthMatch[1] : `tháng ${Number(startDate.slice(5, 7))}`;
      }
    } else if (weekMatch && matchedWeekNum === null) {
      matchedWeekNum = Number(weekMatch[1]) + 1;
      if (monthMatch) matchedMonthLabel = monthMatch[1];
    }
  }

  if (matchedWeekNum !== null) {
    weekNumber = String(matchedWeekNum);
  }
  if (matchedMonthLabel) {
    monthLabel = matchedMonthLabel;
  }

  return { weekNumber, monthLabel, startDate, endDate };
}

export function CreateWeekModal({
  isOpen,
  existingWeeks,
  onClose,
  onCreateWeek,
}: CreateWeekModalProps) {
  const [weekNumber, setWeekNumber] = useState('1');
  const [monthLabel, setMonthLabel] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const defaults = getSuggestedDefaults(existingWeeks);
    setWeekNumber(defaults.weekNumber);
    setMonthLabel(defaults.monthLabel);
    setStartDate(defaults.startDate);
    setEndDate(defaults.endDate);
    setErrorMsg('');
  }, [isOpen, existingWeeks]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, submitting, onClose]);

  const previewSheetName = useMemo(() => {
    const num = weekNumber.trim();
    const label = monthLabel.replace(/\s+/g, ' ').trim();
    const startFmt = formatDayMonth(startDate);
    const endFmt = formatDayMonth(endDate);

    if (!num) return '';
    const prefix = label ? `Tuần ${num} ${label}` : `Tuần ${num}`;
    if (startFmt && endFmt) {
      return `${prefix}: ${startFmt}-${endFmt}`;
    }
    return prefix;
  }, [weekNumber, monthLabel, startDate, endDate]);

  const isDuplicate = useMemo(() => {
    if (!previewSheetName) return false;
    const lower = previewSheetName.toLowerCase();
    return existingWeeks.some((w) => w.name.trim().toLowerCase() === lower);
  }, [previewSheetName, existingWeeks]);

  const dateInvalid = Boolean(startDate && endDate && endDate < startDate);

  if (!isOpen) return null;

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (nextStart) {
      setEndDate(addDaysIso(nextStart, 4));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedNum = weekNumber.trim();
    if (!trimmedNum || !/^\d{1,3}$/.test(trimmedNum) || Number(trimmedNum) < 1) {
      setErrorMsg('Vui lòng nhập số tuần hợp lệ (số nguyên dương).');
      return;
    }
    if (!startDate || !endDate) {
      setErrorMsg('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
      return;
    }
    if (endDate < startDate) {
      setErrorMsg('Ngày kết thúc không được nhỏ hơn ngày bắt đầu.');
      return;
    }
    if (!previewSheetName || previewSheetName.length > 100) {
      setErrorMsg('Tên sheet tuần mới không hợp lệ (tối đa 100 ký tự).');
      return;
    }
    if (isDuplicate) {
      setErrorMsg(`Tuần "${previewSheetName}" đã tồn tại trên Google Sheet. Vui lòng chọn số tuần hoặc ngày khác.`);
      return;
    }

    setSubmitting(true);
    try {
      await onCreateWeek({
        sheetName: previewSheetName,
        weekNumber: Number(trimmedNum),
        monthLabel: monthLabel.trim() || undefined,
        startDate,
        endDate,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tạo sheet tuần mới.',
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
        aria-labelledby="create-week-title"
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
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D9488] text-white">
                <CalendarPlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="create-week-title" className="text-base font-bold text-[#0F172A]">
                  Thêm tuần công tác mới
                </h2>
                <p className="text-xs text-slate-500">
                  Nhân bản sheet mẫu sang tuần mới trên Google Sheet
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              aria-label="Đóng hộp thoại thêm tuần mới"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-week-number"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Số tuần <span className="text-rose-500">*</span>
                </label>
                <input
                  id="new-week-number"
                  type="number"
                  min={1}
                  max={53}
                  required
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(e.target.value)}
                  disabled={submitting}
                  placeholder="VD: 5"
                  className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-semibold text-[#0F172A] tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-week-month"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Tháng / Nhãn <span className="font-normal text-slate-400">(tùy chọn)</span>
                </label>
                <input
                  id="new-week-month"
                  type="text"
                  maxLength={40}
                  value={monthLabel}
                  onChange={(e) => setMonthLabel(e.target.value)}
                  disabled={submitting}
                  placeholder="VD: tháng 12"
                  className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-week-start"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Ngày bắt đầu <span className="text-rose-500">*</span>
                </label>
                <input
                  id="new-week-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  disabled={submitting}
                  className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-week-end"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Ngày kết thúc <span className="text-rose-500">*</span>
                </label>
                <input
                  id="new-week-end"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={submitting}
                  className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] tabular-nums"
                />
              </div>
            </div>

            {/* Sheet Name Live Preview */}
            <div
              className={`rounded-xl border px-4 py-3 space-y-1 ${
                isDuplicate || dateInvalid
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-[#EEF6F8] border-[#B8D4DE]'
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Xem trước tên sheet sẽ tạo
              </div>
              <div
                className={`text-sm font-bold break-words ${
                  isDuplicate || dateInvalid ? 'text-rose-700' : 'text-[#0F4C5C]'
                }`}
              >
                {previewSheetName || '—'}
              </div>
              {isDuplicate && (
                <p className="text-xs font-medium text-rose-600">
                  Tên sheet này đã tồn tại. Vui lòng điều chỉnh số tuần, nhãn hoặc khoảng ngày.
                </p>
              )}
              {dateInvalid && (
                <p className="text-xs font-medium text-rose-600">
                  Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.
                </p>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
              <Info className="h-4 w-4 shrink-0 text-[#0D9488] mt-0.5" aria-hidden="true" />
              <span>
                Hệ thống sẽ nhân bản từ sheet mẫu, giữ nguyên STT, danh sách cán bộ và tiêu đề cột, xóa sạch nội dung lịch cũ và mặc định ở trạng thái <strong>khóa nhập liệu</strong> cho đến khi Quản trị viên bật mở.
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
                disabled={submitting || isDuplicate || dateInvalid || !previewSheetName}
                className="btn-glow-primary inline-flex h-9.5 items-center gap-2 rounded-xl bg-[#0F4C5C] px-5 text-xs font-semibold text-white hover:bg-[#115E59] shadow-xs disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{submitting ? 'Đang tạo tuần mới...' : 'Xác nhận tạo tuần'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
