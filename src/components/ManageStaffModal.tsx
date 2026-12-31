import {
  AlertTriangle,
  Check,
  Info,
  Loader2,
  Pencil,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import type { StaffScheduleRow } from '../types/schedule';

interface ManageStaffModalProps {
  isOpen: boolean;
  sheetName: string;
  staffList: StaffScheduleRow[];
  onClose: () => void;
  onManageStaff: (params: {
    mode: 'add' | 'update' | 'delete';
    sheetName: string;
    staffName?: string;
    oldName?: string;
  }) => Promise<void>;
}

export function ManageStaffModal({
  isOpen,
  sheetName,
  staffList,
  onClose,
  onManageStaff,
}: ManageStaffModalProps) {
  const [newStaffName, setNewStaffName] = useState('');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [confirmDeleteStaff, setConfirmDeleteStaff] = useState<StaffScheduleRow | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setNewStaffName('');
    setEditingStaffId(null);
    setEditingValue('');
    setConfirmDeleteStaff(null);
    setErrorMsg('');
    setBusyKey(null);
  }, [isOpen, sheetName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busyKey) {
        if (confirmDeleteStaff) {
          setConfirmDeleteStaff(null);
        } else if (editingStaffId) {
          setEditingStaffId(null);
          setEditingValue('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, busyKey, confirmDeleteStaff, editingStaffId, onClose]);

  if (!isOpen) return null;

  const isBusy = Boolean(busyKey);

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmed = newStaffName.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Vui lòng nhập đầy đủ "Họ và tên / Chức vụ" (tối thiểu 2 ký tự).');
      return;
    }

    setBusyKey('add');
    try {
      await onManageStaff({
        mode: 'add',
        sheetName,
        staffName: trimmed,
      });
      setNewStaffName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể thêm cán bộ mới.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  const startEdit = (staff: StaffScheduleRow) => {
    setErrorMsg('');
    setConfirmDeleteStaff(null);
    setEditingStaffId(staff.id);
    setEditingValue(staff.name);
  };

  const cancelEdit = () => {
    setEditingStaffId(null);
    setEditingValue('');
  };

  const handleSaveEdit = async (staff: StaffScheduleRow) => {
    setErrorMsg('');
    const trimmed = editingValue.trim();
    const oldName = (staff.rawCellName || staff.name).trim();

    if (trimmed.length < 2) {
      setErrorMsg('Nội dung "Họ và tên / Chức vụ" phải có tối thiểu 2 ký tự.');
      return;
    }
    if (trimmed === staff.name.trim()) {
      cancelEdit();
      return;
    }

    setBusyKey(`edit-${staff.id}`);
    try {
      await onManageStaff({
        mode: 'update',
        sheetName,
        oldName,
        staffName: trimmed,
      });
      cancelEdit();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể cập nhật thông tin cán bộ.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteStaff) return;
    setErrorMsg('');
    const oldName = (confirmDeleteStaff.rawCellName || confirmDeleteStaff.name).trim();

    setBusyKey(`delete-${confirmDeleteStaff.id}`);
    try {
      await onManageStaff({
        mode: 'delete',
        sheetName,
        oldName,
      });
      setConfirmDeleteStaff(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xóa cán bộ khỏi tuần này.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-staff-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !isBusy && onClose()}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="modal-glow relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-[#C3D5E3] overflow-hidden flex flex-col max-h-[88vh]"
        >
          {/* Header */}
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-4 flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F4C5C] text-white">
                <UserCog className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 id="manage-staff-title" className="text-base font-bold text-[#0F172A]">
                  Quản lý cán bộ trên tuần đang chọn
                </h2>
                <p className="text-xs text-[#0F766E] font-semibold truncate" title={sheetName}>
                  {sheetName}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              aria-label="Đóng hộp thoại quản lý cán bộ"
              className="btn-glow-neutral rounded-full border border-transparent p-1.5 text-slate-500 hover:bg-white hover:text-[#0F4C5C]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5 overflow-y-auto flex-1">
            <div className="flex items-start gap-2 rounded-xl border border-[#B8D4DE] bg-[#EEF6F8] px-3.5 py-2.5 text-xs text-[#0F4C5C] leading-relaxed">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#0D9488]" aria-hidden="true" />
              <span>
                Mọi thao tác thêm, sửa, xóa tại đây <strong>chỉ áp dụng riêng cho tuần đang chọn</strong> và không ảnh hưởng đến sheet mẫu hay các tuần khác.
              </span>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {errorMsg}
              </div>
            )}

            {/* Add New Staff Form (single input box for Họ và tên / Chức vụ) */}
            <form onSubmit={handleAddStaff} className="space-y-2">
              <label
                htmlFor="add-staff-input"
                className="block text-xs font-semibold text-[#334155]"
              >
                Thêm cán bộ mới (1 ô duy nhất: Họ và tên / Chức vụ)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="add-staff-input"
                  type="text"
                  maxLength={160}
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  disabled={isBusy}
                  placeholder="VD: Nguyễn Văn A - Chuyên viên Văn hóa"
                  className="field-glow h-10 flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={isBusy || !newStaffName.trim()}
                  className="btn-glow-teal inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0D9488] px-4 text-xs font-semibold text-white hover:bg-[#0F766E] whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {busyKey === 'add' ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{busyKey === 'add' ? 'Đang thêm...' : 'Thêm cán bộ'}</span>
                </button>
              </div>
            </form>

            {/* Delete Confirmation Box */}
            {confirmDeleteStaff && (
              <div
                role="alertdialog"
                aria-labelledby="confirm-delete-staff-title"
                className="rounded-xl border-2 border-rose-300 bg-rose-50/95 p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 text-rose-600 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-1 text-xs leading-relaxed text-rose-900">
                    <div id="confirm-delete-staff-title" className="font-bold text-sm text-rose-800">
                      Xác nhận xóa cán bộ khỏi tuần đang chọn
                    </div>
                    <p>
                      Bạn có chắc chắn muốn xóa{' '}
                      <strong>&ldquo;{confirmDeleteStaff.name}&rdquo;</strong> khỏi tuần{' '}
                      <strong>&ldquo;{sheetName}&rdquo;</strong>? Toàn bộ lịch công tác của người này trong tuần đang chọn ({confirmDeleteStaff.taskCount} đầu việc) sẽ bị mất và không thể hoàn tác.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirmDeleteStaff(null)}
                    className="btn-glow-neutral inline-flex h-8.5 items-center rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#334155]"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleConfirmDelete}
                    className="btn-glow-rose inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-rose-600 bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {busyKey === `delete-${confirmDeleteStaff.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {busyKey === `delete-${confirmDeleteStaff.id}`
                        ? 'Đang xóa...'
                        : 'Xác nhận xóa'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Current Staff List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>Danh sách cán bộ hiện tại ({staffList.length})</span>
                <span className="font-normal text-slate-400">
                  Nhấn Sửa để chỉnh trực tiếp tên/chức vụ
                </span>
              </div>

              {staffList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 py-8 text-center text-xs text-slate-500">
                  Chưa có cán bộ nào trong danh sách của tuần này.
                </div>
              ) : (
                <ul className="divide-y divide-slate-200/80 rounded-xl border border-[#C3D5E3] bg-white overflow-hidden">
                  {staffList.map((staff, idx) => {
                    const isEditingRow = editingStaffId === staff.id;
                    const isRowSaving = busyKey === `edit-${staff.id}`;
                    const isRowDeleting = busyKey === `delete-${staff.id}`;

                    return (
                      <li
                        key={staff.id}
                        className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5 transition-colors duration-150 ${
                          isEditingRow ? 'bg-teal-50/60' : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <span className="w-7 text-xs font-bold text-slate-500 tabular-nums shrink-0">
                          {staff.stt || idx + 1}.
                        </span>

                        {isEditingRow ? (
                          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                            <input
                              type="text"
                              maxLength={160}
                              autoFocus
                              aria-label="Họ và tên / Chức vụ"
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSaveEdit(staff);
                                }
                              }}
                              disabled={isBusy}
                              className="field-glow h-9 flex-1 rounded-lg border border-[#0D9488] bg-white px-3 text-sm font-medium text-[#0F172A]"
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy || !editingValue.trim()}
                                onClick={() => void handleSaveEdit(staff)}
                                className="btn-glow-primary inline-flex h-8.5 items-center gap-1 rounded-lg bg-[#0F4C5C] px-3 text-xs font-semibold text-white disabled:opacity-60"
                              >
                                {isRowSaving ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>Lưu</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={cancelEdit}
                                className="btn-glow-neutral inline-flex h-8.5 items-center rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-slate-600"
                              >
                                Hủy
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-[#0F172A] break-words">
                                {staff.name}
                              </div>
                              {staff.taskCount > 0 && (
                                <div className="text-[11px] text-slate-500 tabular-nums">
                                  {staff.taskCount} đầu việc trong tuần
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => startEdit(staff)}
                                className="btn-glow-neutral inline-flex h-8 items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F4C5C] disabled:opacity-50"
                              >
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  cancelEdit();
                                  setErrorMsg('');
                                  setConfirmDeleteStaff(staff);
                                }}
                                className="btn-glow-rose inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 disabled:opacity-50"
                              >
                                {isRowDeleting ? (
                                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                )}
                                <span>Xóa</span>
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3 flex items-center justify-end shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="btn-glow-primary inline-flex h-9 items-center rounded-xl bg-[#0F4C5C] px-4 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
            >
              Đóng cửa sổ
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
