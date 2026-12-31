import {
  Award,
  Calendar,
  Check,
  FileEdit,
  FileText,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { DayColumnInfo, StaffScheduleRow } from '../types/schedule';
import {
  classifyTask,
  getAvatarTone,
  getLeadershipLabel,
  getStaffDisplayRole,
  getVietnameseInitials,
} from '../utils/taskStyles';

export interface SelectedCellDetail {
  staff: StaffScheduleRow;
  day: DayColumnInfo;
  notesColumnLabel: string;
}

interface TaskDetailModalProps {
  detail: SelectedCellDetail | null;
  canEdit: boolean;
  isWeekOpen: boolean;
  onClose: () => void;
  onSaveCell: (params: {
    staffName: string;
    dayColumn: string;
    content: string;
  }) => Promise<void>;
}

export function TaskDetailModal({
  detail,
  canEdit,
  isWeekOpen,
  onClose,
  onSaveCell,
}: TaskDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!detail) return;
    const { staff, day } = detail;
    const raw = staff.rawCellsByDay[day.key] || '';
    const cell = staff.cellsByDay[day.key];
    const hasItems =
      Boolean(cell) &&
      (cell.morning.length > 0 || cell.afternoon.length > 0 || cell.fullDay.length > 0);

    setDraftContent(raw);
    setErrorMsg('');
    // If editable and cell is empty, go straight to edit mode for faster input
    setIsEditing(canEdit && !hasItems);
  }, [detail, canEdit]);

  useEffect(() => {
    if (!detail) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detail, saving, onClose]);

  if (!detail) return null;

  const { staff, day, notesColumnLabel } = detail;
  const cell = staff.cellsByDay[day.key];
  const avatarTone = getAvatarTone(staff.name);
  const initials = getVietnameseInitials(staff.name);
  const leadershipLabel = getLeadershipLabel(staff);
  const displayRole = getStaffDisplayRole(staff);

  const items: { sessionLabel: string; content: string }[] = [];
  if (cell) {
    cell.morning.forEach((c) => items.push({ sessionLabel: 'Buổi Sáng', content: c }));
    cell.afternoon.forEach((c) => items.push({ sessionLabel: 'Buổi Chiều', content: c }));
    cell.fullDay.forEach((c) => items.push({ sessionLabel: 'Trong ngày', content: c }));
  }

  const appendTemplate = (prefix: string) => {
    setDraftContent((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) return `${prefix} `;
      return `${trimmed}\n${prefix} `;
    });
  };

  const handleSave = async () => {
    setErrorMsg('');
    setSaving(true);
    try {
      await onSaveCell({
        staffName: staff.name,
        dayColumn: day.label,
        content: draftContent.trim(),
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
        aria-labelledby="task-modal-title"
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
          {/* Light Editorial Header */}
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-4 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ring-1 ${avatarTone.bg} ${avatarTone.text} ${avatarTone.ring}`}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="task-modal-title" className="text-base font-bold text-[#0F172A] truncate">
                    {staff.name}
                  </h2>
                  {leadershipLabel ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                      <Award className="h-3 w-3" aria-hidden="true" />
                      {leadershipLabel}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-[#334155]">{displayRole}</span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" aria-hidden="true" />
                  <span>
                    {day.label}
                    {day.dateHint ? ` (${day.dateHint})` : ''}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Đóng chi tiết công việc"
              className="btn-glow-neutral rounded-full border border-transparent p-1.5 text-slate-500 hover:bg-white hover:text-[#0F4C5C]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 max-h-[68vh] overflow-y-auto space-y-5">
            {!canEdit && !isWeekOpen && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-600">
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span>
                  Tuần làm việc này đang khóa nhập liệu. Liên hệ Quản trị viên để mở khóa nếu cần chỉnh sửa.
                </span>
              </div>
            )}

            {isEditing && canEdit ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Nhập / Chỉnh sửa nội dung ngày
                  </span>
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
                    {draftContent && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setDraftContent('')}
                        className="btn-glow-rose rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Xóa trắng
                      </button>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {errorMsg}
                  </div>
                )}

                <textarea
                  rows={6}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  disabled={saving}
                  placeholder="Nhập nội dung lịch công tác (ví dụ: Sáng: Họp giao ban...&#10;Chiều: Kiểm tra cơ sở...)"
                  className="field-glow w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400"
                />
                <p className="text-[11px] text-slate-500">
                  Nội dung sau khi lưu sẽ được ghi trực tiếp vào Google Sheet tuần đang chọn.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Nội dung công việc trong ngày ({items.length})
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="btn-glow-neutral inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F3D5E] hover:bg-white"
                    >
                      <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chỉnh sửa</span>
                    </button>
                  )}
                </div>

                {items.length === 0 ? (
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-4 text-sm text-rose-700">
                    Chưa có đầu việc được cập nhật cho ngày này.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((item, idx) => {
                      const cls = classifyTask(item.content);
                      return (
                        <div
                          key={idx}
                          className={`rounded-r-xl rounded-l-xs border border-[#E2E8F0] p-3.5 ${cls.cardClass}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <span className={`text-xs font-semibold ${cls.sessionTextClass}`}>
                              {item.sessionLabel}
                            </span>
                            {cls.categoryLabel && cls.dotClass && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#334155] border border-[#E2E8F0]">
                                <span className={`h-1.5 w-1.5 rounded-full ${cls.dotClass}`} />
                                {cls.categoryLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-sm leading-relaxed text-[#0F172A] whitespace-pre-line">
                            {item.content}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{notesColumnLabel || 'Ghi chú / Cuối tuần'}</span>
              </div>
              {staff.notes ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-sm text-[#334155] whitespace-pre-line">
                  {staff.notes}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  Không có ghi chú hoặc lịch cuối tuần bổ sung.
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3 flex flex-wrap items-center justify-end gap-2.5">
            {isEditing && canEdit ? (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (items.length > 0) {
                      setDraftContent(staff.rawCellsByDay[day.key] || '');
                      setIsEditing(false);
                    } else {
                      onClose();
                    }
                  }}
                  className="btn-glow-neutral inline-flex h-9 items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="btn-glow-primary inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0F4C5C] px-4 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{saving ? 'Đang lưu...' : 'Lưu lịch'}</span>
                </button>
              </>
            ) : (
              <>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="btn-glow-teal inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 text-xs font-semibold text-white hover:bg-[#0F766E]"
                  >
                    <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nhập / Sửa lịch</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-glow-primary inline-flex h-9 items-center rounded-xl bg-[#0F4C5C] px-4 text-xs font-semibold text-white hover:bg-[#115E59]"
                >
                  Đóng cửa sổ
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
