import { Calendar, Check, FileEdit, Loader2, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { DayColumnInfo, DayKey, StaffScheduleRow } from '../types/schedule';

interface ScheduleEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  staffList: StaffScheduleRow[];
  dayColumns: DayColumnInfo[];
  notesColumnLabel: string;
  initialStaffId?: string;
  initialColumnKey?: DayKey | 'notes';
  onSave: (params: {
    staffName: string;
    dayColumn: string;
    content: string;
  }) => Promise<void>;
}

export function ScheduleEditorModal({
  isOpen,
  onClose,
  staffList,
  dayColumns,
  notesColumnLabel,
  initialStaffId,
  initialColumnKey,
  onSave,
}: ScheduleEditorModalProps) {
  const columnOptions = useMemo(() => {
    const cols: { key: DayKey | 'notes'; label: string; rawColumnName: string }[] =
      dayColumns.map((d) => ({
        key: d.key,
        label: d.dateHint ? `${d.label} (${d.dateHint})` : d.label,
        rawColumnName: d.label,
      }));
    if (notesColumnLabel) {
      cols.push({
        key: 'notes',
        label: notesColumnLabel,
        rawColumnName: notesColumnLabel,
      });
    }
    return cols;
  }, [dayColumns, notesColumnLabel]);

  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [selectedColKey, setSelectedColKey] = useState<DayKey | 'notes'>('mon');
  const [content, setContent] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const wasOpenRef = useRef(false);

  // Initialize selection only when modal transitions from closed to open
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setErrorMsg('');

    const defaultStaff =
      staffList.find((s) => s.id === initialStaffId) || staffList[0];
    const defaultCol =
      columnOptions.find((c) => c.key === initialColumnKey) || columnOptions[0];

    const staffId = defaultStaff?.id || '';
    const colKey = defaultCol?.key || 'mon';

    setSelectedStaffId(staffId);
    setSelectedColKey(colKey);

    if (defaultStaff) {
      setContent(
        colKey === 'notes'
          ? defaultStaff.rawNotes
          : defaultStaff.rawCellsByDay[colKey] || '',
      );
    } else {
      setContent('');
    }
  }, [isOpen, initialStaffId, initialColumnKey, staffList, columnOptions, wasOpenRef]);

  // Sync textarea when user switches staff or day column inside modal
  const handleStaffChange = (nextStaffId: string) => {
    setSelectedStaffId(nextStaffId);
    const staff = staffList.find((s) => s.id === nextStaffId);
    if (staff) {
      setContent(
        selectedColKey === 'notes'
          ? staff.rawNotes
          : staff.rawCellsByDay[selectedColKey] || '',
      );
    }
  };

  const handleColChange = (nextColKey: DayKey | 'notes') => {
    setSelectedColKey(nextColKey);
    const staff = staffList.find((s) => s.id === selectedStaffId);
    if (staff) {
      setContent(
        nextColKey === 'notes'
          ? staff.rawNotes
          : staff.rawCellsByDay[nextColKey] || '',
      );
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);
  const selectedCol = columnOptions.find((c) => c.key === selectedColKey);

  const appendTemplate = (prefix: string) => {
    setContent((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return `${prefix} `;
      return `${trimmed}\n${prefix} `;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStaff || !selectedCol) {
      setErrorMsg('Vui lòng chọn đầy đủ cán bộ và cột ngày cần cập nhật.');
      return;
    }

    setErrorMsg('');
    setSaving(true);
    try {
      await onSave({
        staffName: selectedStaff.name,
        dayColumn: selectedCol.rawColumnName,
        content: content.trim(),
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể lưu lịch công tác.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-editor-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !saving && onClose()}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="modal-glow relative z-10 w-full max-w-xl rounded-2xl bg-white shadow-xl border border-[#C3D5E3] overflow-hidden"
        >
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D9488] text-white">
                <FileEdit className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="schedule-editor-title" className="text-base font-bold text-[#0F172A]">
                  Nhập / Cập nhật Lịch công tác
                </h2>
                <p className="text-xs text-slate-500">
                  Đồng bộ trực tiếp về đúng ô trên Google Sheet tuần đang chọn
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Đóng trình nhập lịch"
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
                  htmlFor="editor-staff-select"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]"
                >
                  <User className="h-3.5 w-3.5 text-[#0F3D5E]" aria-hidden="true" />
                  <span>Cán bộ, công chức</span>
                </label>
                <select
                  id="editor-staff-select"
                  value={selectedStaffId}
                  onChange={(e) => handleStaffChange(e.target.value)}
                  disabled={saving}
                  className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A]"
                >
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stt ? `${s.stt}. ` : ''}
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="editor-day-select"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#0D9488]" aria-hidden="true" />
                  <span>Ngày / Cột dữ liệu</span>
                </label>
                <select
                  id="editor-day-select"
                  value={selectedColKey}
                  onChange={(e) => handleColChange(e.target.value as DayKey | 'notes')}
                  disabled={saving}
                  className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A]"
                >
                  {columnOptions.map((col) => (
                    <option key={col.key} value={col.key}>
                      {col.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="editor-content-textarea"
                  className="text-xs font-semibold text-[#334155]"
                >
                  Nội dung công việc
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => appendTemplate('Sáng:')}
                    className="btn-glow-neutral rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#0F3D5E] hover:bg-white"
                  >
                    + Sáng:
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => appendTemplate('Chiều:')}
                    className="btn-glow-neutral rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#0F766E] hover:bg-white"
                  >
                    + Chiều:
                  </button>
                  {content && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setContent('')}
                      className="btn-glow-rose rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Xóa trắng
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id="editor-content-textarea"
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                disabled={saving}
                placeholder="Nhập nội dung công việc trong ngày (ví dụ: Sáng: Dự họp giao ban...&#10;Chiều: Xử lý hồ sơ chuyên môn...)"
                className="field-glow w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400"
              />
              <p className="text-[11px] text-slate-500">
                Mẹo: Dùng <strong className="text-[#334155]">Sáng:</strong> và{' '}
                <strong className="text-[#334155]">Chiều:</strong> trên từng dòng để bảng lịch hiển thị tách buổi gọn gàng. Để trống nếu muốn xóa lịch ô này.
              </p>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="btn-glow-neutral inline-flex h-9.5 items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-glow-primary inline-flex h-9.5 items-center gap-2 rounded-xl bg-[#0F4C5C] px-5 text-xs font-semibold text-white hover:bg-[#115E59] shadow-xs disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{saving ? 'Đang lưu...' : 'Lưu lịch'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
