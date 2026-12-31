import { Award, Calendar, FileEdit, Lock, Plus, Search, User, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { DayColumnInfo, DayKey, ParsedSheetData, StaffScheduleRow } from '../types/schedule';
import { ALL_DAYS_ORDER, normalizeVietnameseSearch } from '../utils/sheetParser';
import {
  classifyTask,
  getAvatarTone,
  getLeadershipLabel,
  getStaffDisplayRole,
  getVietnameseInitials,
} from '../utils/taskStyles';
import { ScheduleEditorModal } from './ScheduleEditorModal';
import { TaskDetailModal, type SelectedCellDetail } from './TaskDetailModal';

interface WeeklyScheduleTabProps {
  data: ParsedSheetData;
  selectedStaffId: string;
  onSelectStaffId: (staffId: string) => void;
  canEdit: boolean;
  isWeekOpen: boolean;
  onSaveCell: (params: {
    staffName: string;
    dayColumn: string;
    content: string;
  }) => Promise<void>;
}

type ViewMode = 'matrix' | 'cards' | 'by-day';

function HighlightText({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const normText = normalizeVietnameseSearch(text);
  const normQuery = normalizeVietnameseSearch(query);
  const idx = normText.indexOf(normQuery);
  if (idx === -1) return <>{text}</>;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + query.trim().length);
  const after = text.slice(idx + query.trim().length);

  return (
    <>
      {before}
      <mark className="rounded-xs bg-[#FEF3C7] px-0.5 text-slate-900">{match}</mark>
      {after}
    </>
  );
}

function TaskChipsCell({
  staff,
  day,
  searchQuery,
  onOpenDetail,
  compact = true,
  canEdit = false,
}: {
  staff: StaffScheduleRow;
  day: DayColumnInfo;
  searchQuery: string;
  onOpenDetail: () => void;
  compact?: boolean;
  canEdit?: boolean;
}) {
  const cell = staff.cellsByDay[day.key];
  const morning = cell?.morning ?? [];
  const afternoon = cell?.afternoon ?? [];
  const fullDay = cell?.fullDay ?? [];
  const hasAny = morning.length > 0 || afternoon.length > 0 || fullDay.length > 0;

  if (!hasAny) {
    if (canEdit) {
      return (
        <button
          type="button"
          onClick={onOpenDetail}
          className="table-cell-glow w-full min-h-[42px] rounded-lg border border-dashed border-slate-300/90 bg-slate-50/40 px-2 py-2 text-center text-[11px] xl:text-[11.5px] leading-tight text-slate-500 hover:text-[#0F766E] flex items-center justify-center gap-1 min-w-0"
          title="Nhấn để nhập lịch cho ngày này"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="break-words whitespace-normal">Nhập lịch</span>
        </button>
      );
    }
    if (!staff.hasSchedule) {
      return (
        <button
          type="button"
          onClick={onOpenDetail}
          className="btn-glow-rose flex w-full min-w-0 items-center justify-center rounded-lg bg-rose-50/90 border border-rose-200/80 px-1.5 py-1.5 text-[10.5px] leading-tight font-medium text-rose-600 hover:bg-rose-100/80 break-words whitespace-normal text-center"
        >
          Chưa cập nhật
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={onOpenDetail}
        className="table-cell-glow w-full h-full min-h-[38px] rounded-lg border border-transparent px-2 text-center text-slate-300 hover:text-slate-600 text-xs"
        title="Nhấn để xem chi tiết"
      >
        —
      </button>
    );
  }

  const combinedText = [...morning, ...afternoon, ...fullDay].join(' ');
  const cls = classifyTask(combinedText);
  const hasExplicitSessions = morning.length > 0 || afternoon.length > 0;

  return (
    <button
      type="button"
      onClick={onOpenDetail}
      className="block w-full min-w-0 max-w-full text-left group/cell focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded-lg"
      title="Nhấn để xem chi tiết công việc"
    >
      <div
        className={`table-cell-glow relative w-full min-w-0 max-w-full overflow-hidden rounded-r-lg rounded-l-xs border border-[#E2E8F0] px-2 py-2 text-[11.5px] xl:text-[12px] leading-[1.45] text-[#334155] break-words [overflow-wrap:anywhere] whitespace-normal ${cls.cardClass}`}
      >
        {cls.dotClass && (
          <span
            className={`absolute top-2 right-1.5 h-1.5 w-1.5 rounded-full ${cls.dotClass}`}
            title={cls.categoryLabel ?? undefined}
            aria-hidden="true"
          />
        )}

        <div
          className={`${cls.dotClass ? 'pr-3' : ''} space-y-1 min-w-0 max-w-full break-words [overflow-wrap:anywhere] whitespace-normal`}
        >
          {hasExplicitSessions ? (
            <>
              {morning.length > 0 && (
                <div className="min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
                  <span className="font-semibold text-[#0F3D5E] mr-1">Sáng:</span>
                  <HighlightText text={morning.join('; ')} query={searchQuery} />
                </div>
              )}
              {afternoon.length > 0 && (
                <div className="min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
                  <span className="font-semibold text-[#0F766E] mr-1">Chiều:</span>
                  <HighlightText text={afternoon.join('; ')} query={searchQuery} />
                </div>
              )}
              {fullDay.length > 0 && (
                <div className="space-y-0.5 min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
                  {fullDay.map((line, i) => (
                    <div key={i} className="min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
                      <HighlightText text={line} query={searchQuery} />
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-0.5 min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
              {fullDay.map((line, i) => (
                <div key={i} className="min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
                  <HighlightText text={line} query={searchQuery} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

export function WeeklyScheduleTab({
  data,
  selectedStaffId,
  onSelectStaffId,
  canEdit,
  isWeekOpen,
  onSaveCell,
}: WeeklyScheduleTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDay, setSelectedDay] = useState<DayKey | 'all'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('matrix');
  const [modalDetail, setModalDetail] = useState<SelectedCellDetail | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorStaffId, setEditorStaffId] = useState<string | undefined>(undefined);
  const [editorColKey, setEditorColKey] = useState<DayKey | 'notes' | undefined>(undefined);

  const openQuickEditor = (staffId?: string, colKey?: DayKey | 'notes') => {
    setEditorStaffId(
      staffId || (selectedStaffId !== 'all' ? selectedStaffId : data.staffList[0]?.id),
    );
    setEditorColKey(
      colKey || (selectedDay !== 'all' ? selectedDay : data.dayColumns[0]?.key || 'mon'),
    );
    setEditorOpen(true);
  };

  const daysToShow = useMemo(() => {
    const baseDays =
      data.dayColumns.length > 0
        ? data.dayColumns
        : ALL_DAYS_ORDER.slice(0, 6).map((d) => ({
            key: d.key,
            label: d.label,
            dateHint: '',
            colIndices: [],
          }));
    if (selectedDay === 'all') return baseDays;
    return baseDays.filter((d) => d.key === selectedDay);
  }, [data.dayColumns, selectedDay]);

  const filteredStaff = useMemo(() => {
    const q = normalizeVietnameseSearch(searchQuery);

    return data.staffList.filter((staff) => {
      if (selectedStaffId !== 'all' && staff.id !== selectedStaffId) {
        return false;
      }

      if (selectedDay !== 'all') {
        const cell = staff.cellsByDay[selectedDay];
        const hasDayContent =
          cell &&
          (cell.morning.length > 0 || cell.afternoon.length > 0 || cell.fullDay.length > 0);
        if (!hasDayContent && q) return false;
      }

      if (!q) return true;

      const matchName = normalizeVietnameseSearch(staff.name).includes(q);
      const matchRole = normalizeVietnameseSearch(staff.role).includes(q);
      const matchNotes = normalizeVietnameseSearch(staff.notes).includes(q);
      const matchTasks = staff.tasks.some((t) => {
        if (selectedDay !== 'all' && t.dayKey !== selectedDay) return false;
        return normalizeVietnameseSearch(t.content).includes(q);
      });

      return matchName || matchRole || matchNotes || matchTasks;
    });
  }, [data.staffList, searchQuery, selectedStaffId, selectedDay]);

  const hasActiveFilter =
    searchQuery.trim() !== '' || selectedStaffId !== 'all' || selectedDay !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    onSelectStaffId('all');
    setSelectedDay('all');
  };

  if (data.layoutMode === 'raw') {
    const q = normalizeVietnameseSearch(searchQuery);
    const filteredRaw = data.rawTableRows.filter((row) =>
      !q ? true : row.some((c) => normalizeVietnameseSearch(c).includes(q)),
    );

    return (
      <div className="space-y-4">
        <div className="gov-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm nội dung trong bảng..."
              className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-slate-50/70 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            Hiển thị {filteredRaw.length} dòng dữ liệu
          </span>
        </div>

        <div className="gov-card overflow-hidden">
          <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90">
                {data.tableHeaders.map((h, i) => (
                  <th key={i} className="px-2.5 py-3 font-semibold text-slate-700 break-words [overflow-wrap:anywhere] whitespace-normal align-top">
                    {h || `Cột ${i + 1}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRaw.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/90 transition-all duration-200">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-2.5 align-top text-slate-800 break-words [overflow-wrap:anywhere] whitespace-normal">
                      <HighlightText text={cell} query={searchQuery} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Card */}
      <div className="gov-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh theo tên cán bộ hoặc công việc..."
                aria-label="Tìm theo tên cán bộ hoặc nội dung công việc"
                className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-teal-50 hover:text-[#0F4C5C] hover:ring-2 hover:ring-teal-500/20 transition-all duration-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Staff Filter */}
            <div className="relative sm:w-64">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                value={selectedStaffId}
                onChange={(e) => onSelectStaffId(e.target.value)}
                aria-label="Lọc theo cán bộ, công chức"
                className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pl-10 pr-3 text-sm font-medium text-slate-800"
              >
                <option value="all">Tất cả cán bộ ({data.staffList.length})</option>
                {data.staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.stt ? `${s.stt}. ` : ''}
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* View Mode Segmented Controls */}
          <div className="flex items-center justify-between sm:justify-end gap-3">
            <div
              role="group"
              aria-label="Chế độ hiển thị lịch"
              className="inline-flex items-center gap-1 rounded-full bg-[#E2ECF2] border border-[#C3D5E3] p-1 shadow-inner"
            >
              <button
                type="button"
                onClick={() => setViewMode('matrix')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                  viewMode === 'matrix'
                    ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                    : 'pill-glow border border-transparent text-slate-600'
                }`}
              >
                Bảng tổng hợp
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                  viewMode === 'cards'
                    ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                    : 'pill-glow border border-transparent text-slate-600'
                }`}
              >
                Thẻ cán bộ
              </button>
              <button
                type="button"
                onClick={() => setViewMode('by-day')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                  viewMode === 'by-day'
                    ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                    : 'pill-glow border border-transparent text-slate-600'
                }`}
              >
                Theo từng ngày
              </button>
            </div>
          </div>
        </div>

        {/* Day Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-slate-200/80">
          <div className="flex flex-wrap items-center gap-1.5 py-1">
            <Calendar className="h-4 w-4 text-[#0D9488] shrink-0 mr-1" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setSelectedDay('all')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                selectedDay === 'all'
                  ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                  : 'pill-glow bg-[#EEF3F8] border border-[#C3D5E3] text-[#334155]'
              }`}
            >
              Cả tuần
            </button>
            {(data.dayColumns.length > 0 ? data.dayColumns : ALL_DAYS_ORDER.slice(0, 6)).map(
              (day) => {
                const dateHint =
                  'dateHint' in day && typeof day.dateHint === 'string' ? day.dateHint : '';
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedDay(day.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                      selectedDay === day.key
                        ? 'btn-glow-primary bg-[#0F4C5C] text-white shadow-xs'
                        : 'pill-glow bg-[#EEF3F8] border border-[#C3D5E3] text-[#334155]'
                    }`}
                  >
                    <span>{day.label}</span>
                    {dateHint && (
                      <span
                        className={`ml-1 font-normal tabular-nums ${
                          selectedDay === day.key ? 'text-teal-100' : 'text-slate-500'
                        }`}
                      >
                        · {dateHint}
                      </span>
                    )}
                  </button>
                );
              },
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span className="tabular-nums font-medium">
              Hiển thị {filteredStaff.length} / {data.staffList.length} thành viên
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg px-2 py-1 font-semibold text-[#0F4C5C] hover:bg-teal-50 hover:text-[#0D9488] hover:shadow-[0_0_0_2px_rgba(13,148,136,0.14)] whitespace-nowrap shrink-0 transition-all duration-200"
              >
                Xóa bộ lọc
              </button>
            )}
            {canEdit ? (
              <button
                type="button"
                onClick={() => openQuickEditor()}
                className="btn-glow-teal inline-flex h-8.5 items-center gap-1.5 rounded-full bg-[#0D9488] px-4 text-xs font-semibold text-white hover:bg-[#0F766E] shadow-sm whitespace-nowrap shrink-0"
              >
                <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nhập / Cập nhật lịch</span>
              </button>
            ) : (
              <span className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-slate-100 border border-slate-300/90 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0">
                <Lock className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <span>Đang khóa nhập liệu</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Empty Filter State */}
      {filteredStaff.length === 0 ? (
        <div className="gov-card py-14 px-6 text-center space-y-2.5">
          <p className="text-base font-semibold text-slate-900">
            Không tìm thấy lịch công tác phù hợp
          </p>
          <p className="text-sm text-slate-500">
            Thử thay đổi từ khóa tìm kiếm hoặc chọn lại cán bộ / ngày trong tuần.
          </p>
          {hasActiveFilter && (
            <div className="pt-2">
              <button
                type="button"
                onClick={resetFilters}
                className="btn-glow-neutral inline-flex h-9 items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
              >
                Hiển thị tất cả
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'matrix' ? (
        <div className="gov-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-100 bg-[#F8FAFC] text-[11px] text-slate-500">
            <span>
              {canEdit
                ? 'Nhấn vào ô ngày bất kỳ để xem chi tiết hoặc nhập/chỉnh sửa lịch trực tiếp'
                : 'Nhấn vào ô công việc bất kỳ để xem chi tiết đầy đủ (Tuần đang khóa nhập liệu)'}
            </span>
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0284C7]" /> Họp / Hội nghị
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0D9488]" /> Tiếp nhận hồ sơ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#B45309]" /> Kiểm tra / Thẩm định
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-600" /> Cơ sở / Địa bàn
              </span>
            </div>
          </div>

          {/* Desktop / Tablet Matrix Table (strictly 100% width, zero horizontal scroll) */}
          <div className="hidden md:block w-full overflow-hidden">
            {(() => {
              const hasNotes = Boolean(data.notesColumnLabel);
              const dayCount = daysToShow.length || 1;
              const notesWidth = hasNotes ? 14 : 0;
              const sttWidth = 4;
              const nameWidth = dayCount === 1 ? 22 : 17;
              const remainingForDays = 100 - sttWidth - nameWidth - notesWidth;
              const dayColWidth =
                dayCount === 5 && hasNotes
                  ? 13
                  : Number((remainingForDays / dayCount).toFixed(4));

              return (
                <table className="w-full table-fixed border-collapse text-left text-sm">
                  <colgroup>
                    <col style={{ width: `${sttWidth}%` }} />
                    <col style={{ width: `${nameWidth}%` }} />
                    {daysToShow.map((day) => (
                      <col key={day.key} style={{ width: `${dayColWidth}%` }} />
                    ))}
                    {hasNotes && <col style={{ width: `${notesWidth}%` }} />}
                  </colgroup>
                  <thead>
                    <tr className="border-b-2 border-[#CBD5E1] bg-[#EEF4F7]">
                      <th className="overflow-hidden px-1 py-3 text-center text-[11px] xl:text-xs font-bold text-[#0F4C5C] border-r border-[#D5E0EC] align-middle">
                        STT
                      </th>
                      <th className="overflow-hidden px-2 xl:px-3 py-3 text-[11.5px] xl:text-xs font-bold text-[#0F4C5C] border-r border-[#CBD5E1] break-words [overflow-wrap:anywhere] whitespace-normal align-middle">
                        Họ và tên / Chức vụ
                      </th>
                      {daysToShow.map((day) => (
                        <th
                          key={day.key}
                          className="overflow-hidden px-1.5 xl:px-2 py-2.5 text-center border-l border-[#D5E0EC] break-words whitespace-normal align-middle"
                        >
                          <div className="text-[11.5px] xl:text-[12.5px] font-bold text-[#0F172A] leading-tight">
                            {day.label}
                          </div>
                          {day.dateHint && (
                            <div className="mt-0.5 text-[10px] xl:text-[11px] font-semibold text-[#0F766E] tabular-nums leading-tight">
                              {day.dateHint}
                            </div>
                          )}
                        </th>
                      ))}
                      {hasNotes && (
                        <th className="overflow-hidden px-2 xl:px-2.5 py-2.5 text-center text-[11.5px] xl:text-xs font-bold text-[#0F4C5C] border-l border-[#D5E0EC] break-words [overflow-wrap:anywhere] whitespace-normal align-middle leading-tight">
                          {data.notesColumnLabel}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {filteredStaff.map((staff, idx) => {
                      const avatarTone = getAvatarTone(staff.name);
                      const initials = getVietnameseInitials(staff.name);
                      const leadershipLabel = getLeadershipLabel(staff);
                      const displayRole = getStaffDisplayRole(staff);

                      return (
                        <motion.tr
                          key={staff.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.22) }}
                          className="group transition-colors duration-200 even:bg-[#FBFDFF] hover:bg-[#F3FAFB]"
                        >
                          <td className="overflow-hidden px-1 py-2.5 text-center align-top text-xs font-semibold text-slate-500 tabular-nums border-r border-slate-100">
                            {staff.stt || idx + 1}
                          </td>
                          <td className="overflow-hidden px-2 xl:px-2.5 py-2.5 align-top border-r border-slate-200 break-words [overflow-wrap:anywhere] whitespace-normal">
                            <div className="flex items-start gap-2 min-w-0">
                              <div
                                className={`hidden lg:flex h-6 w-6 xl:h-7 xl:w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-1 mt-0.5 ${avatarTone.bg} ${avatarTone.text} ${avatarTone.ring}`}
                                aria-hidden="true"
                              >
                                {initials}
                              </div>
                              <div className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] whitespace-normal">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectStaffId(selectedStaffId === staff.id ? 'all' : staff.id)
                                  }
                                  className="text-left max-w-full break-words [overflow-wrap:anywhere] whitespace-normal focus-visible:outline-none focus-visible:underline"
                                >
                                  <div className="text-[12px] xl:text-[13px] font-semibold text-slate-900 leading-snug group-hover:text-[#0F3D5E] transition-colors duration-200 break-words [overflow-wrap:anywhere] whitespace-normal">
                                    <HighlightText text={staff.name} query={searchQuery} />
                                  </div>
                                </button>

                                <div className="mt-1 flex flex-wrap items-center gap-1 min-w-0">
                                  {leadershipLabel ? (
                                    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-1.5 py-0.5 text-[10px] leading-tight font-semibold text-[#B45309] break-words whitespace-normal">
                                      <Award className="h-2.5 w-2.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                                      <span>{leadershipLabel}</span>
                                    </span>
                                  ) : (
                                    <span className="text-[10.5px] font-medium text-slate-500 leading-tight break-words [overflow-wrap:anywhere] whitespace-normal">
                                      <HighlightText text={displayRole} query={searchQuery} />
                                    </span>
                                  )}
                                  {staff.hasSchedule ? (
                                    <span className="text-[10.5px] font-medium text-[#0D9488] tabular-nums leading-tight">
                                      · {staff.taskCount} việc
                                    </span>
                                  ) : (
                                    <span className="inline-flex max-w-full items-center rounded-full bg-rose-50 border border-rose-200/80 px-1.5 py-0.5 text-[10px] leading-tight font-medium text-rose-600 break-words whitespace-normal">
                                      Chưa cập nhật
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          {daysToShow.map((day) => (
                            <td
                              key={day.key}
                              className="overflow-hidden px-1.5 xl:px-2 py-2 align-top border-l border-slate-100 break-words [overflow-wrap:anywhere] whitespace-normal"
                            >
                              <TaskChipsCell
                                staff={staff}
                                day={day}
                                searchQuery={searchQuery}
                                compact={false}
                                canEdit={canEdit}
                                onOpenDetail={() =>
                                  setModalDetail({
                                    staff,
                                    day,
                                    notesColumnLabel: data.notesColumnLabel,
                                  })
                                }
                              />
                            </td>
                          ))}
                          {hasNotes && (
                            <td className="overflow-hidden px-1.5 xl:px-2 py-2 align-top border-l border-slate-200/70 text-[11.5px] xl:text-[12px] leading-[1.45] text-slate-700 break-words [overflow-wrap:anywhere] whitespace-normal">
                              {canEdit ? (
                                <button
                                  type="button"
                                  onClick={() => openQuickEditor(staff.id, 'notes')}
                                  className="block w-full min-w-0 max-w-full text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
                                  title={`Nhấn để cập nhật ${data.notesColumnLabel}`}
                                >
                                  {staff.notes ? (
                                    <div className="table-cell-glow w-full min-w-0 max-w-full overflow-hidden rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-2 break-words [overflow-wrap:anywhere] whitespace-normal">
                                      <HighlightText text={staff.notes} query={searchQuery} />
                                    </div>
                                  ) : (
                                    <span className="table-cell-glow flex w-full min-h-[42px] items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300/90 bg-slate-50/40 px-2 py-2 text-[11px] xl:text-[11.5px] leading-tight text-slate-500 hover:text-[#0F766E] break-words whitespace-normal">
                                      <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                      <span>Ghi chú</span>
                                    </span>
                                  )}
                                </button>
                              ) : staff.notes ? (
                                <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/70 px-2 py-2 break-words [overflow-wrap:anywhere] whitespace-normal">
                                  <HighlightText text={staff.notes} query={searchQuery} />
                                </div>
                              ) : (
                                <div className="min-h-[38px] flex items-center justify-center text-slate-300 select-none">
                                  —
                                </div>
                              )}
                            </td>
                          )}
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              );
            })()}
          </div>

          {/* Mobile Stacked Fallback (prevents cramped table & horizontal scroll on phones) */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredStaff.map((staff, idx) => {
              const avatarTone = getAvatarTone(staff.name);
              const initials = getVietnameseInitials(staff.name);
              const leadershipLabel = getLeadershipLabel(staff);
              const displayRole = getStaffDisplayRole(staff);

              return (
                <div key={staff.id} className="p-3.5 space-y-3 bg-white">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${avatarTone.bg} ${avatarTone.text} ${avatarTone.ring}`}
                        aria-hidden="true"
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 break-words">
                          <span className="text-slate-400 tabular-nums mr-1">
                            {staff.stt || idx + 1}.
                          </span>
                          <HighlightText text={staff.name} query={searchQuery} />
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          {leadershipLabel ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                              <Award className="h-2.5 w-2.5 text-[#B45309]" aria-hidden="true" />
                              {leadershipLabel}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">{displayRole}</span>
                          )}
                          {staff.hasSchedule ? (
                            <span className="text-[11px] font-medium text-[#0D9488] tabular-nums">
                              · {staff.taskCount} việc
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200/80 px-2 py-0.5 text-[10px] font-medium text-rose-600">
                              Chưa cập nhật
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {daysToShow.map((day) => {
                      const cell = staff.cellsByDay[day.key];
                      const hasAny =
                        cell &&
                        (cell.morning.length > 0 ||
                          cell.afternoon.length > 0 ||
                          cell.fullDay.length > 0);
                      if (!hasAny && !canEdit) return null;

                      return (
                        <div key={day.key} className="space-y-1">
                          <div className="text-[11px] font-bold text-[#0F4C5C]">
                            {day.label}
                            {day.dateHint ? ` (${day.dateHint})` : ''}
                          </div>
                          <TaskChipsCell
                            staff={staff}
                            day={day}
                            searchQuery={searchQuery}
                            compact={false}
                            canEdit={canEdit}
                            onOpenDetail={() =>
                              setModalDetail({
                                staff,
                                day,
                                notesColumnLabel: data.notesColumnLabel,
                              })
                            }
                          />
                        </div>
                      );
                    })}

                    {data.notesColumnLabel && (staff.notes || canEdit) && (
                      <div className="space-y-1 pt-1">
                        <div className="text-[11px] font-bold text-[#0F4C5C]">
                          {data.notesColumnLabel}
                        </div>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => openQuickEditor(staff.id, 'notes')}
                            className="w-full text-left"
                          >
                            {staff.notes ? (
                              <div className="table-cell-glow rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2 text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                                <HighlightText text={staff.notes} query={searchQuery} />
                              </div>
                            ) : (
                              <span className="table-cell-glow flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300/90 bg-slate-50/40 px-2 py-2 text-xs text-slate-500">
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Ghi chú</span>
                              </span>
                            )}
                          </button>
                        ) : (
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200/70 px-2.5 py-2 text-xs text-slate-700 break-words [overflow-wrap:anywhere]">
                            <HighlightText text={staff.notes} query={searchQuery} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredStaff.map((staff, idx) => {
            const avatarTone = getAvatarTone(staff.name);
            const initials = getVietnameseInitials(staff.name);
            const leadershipLabel = getLeadershipLabel(staff);
            const displayRole = getStaffDisplayRole(staff);

            return (
              <motion.article
                key={staff.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.22) }}
                className="gov-card card-glow p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ${avatarTone.bg} ${avatarTone.text} ${avatarTone.ring}`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">
                        <span className="text-slate-400 tabular-nums mr-1.5">
                          {staff.stt || idx + 1}.
                        </span>
                        <HighlightText text={staff.name} query={searchQuery} />
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {leadershipLabel ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5 text-[10.5px] font-semibold text-[#B45309]">
                            <Award className="h-3 w-3 text-[#B45309]" aria-hidden="true" />
                            {leadershipLabel}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">{displayRole}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {staff.hasSchedule ? (
                    <span className="inline-flex items-center rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E] tabular-nums shrink-0">
                      {staff.taskCount} việc
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-rose-600 shrink-0">
                      Chưa cập nhật
                    </span>
                  )}
                </div>

                {staff.taskCount === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    Cán bộ chưa cập nhật lịch công tác trong tuần này.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {daysToShow.map((day) => {
                      const cell = staff.cellsByDay[day.key];
                      const hasAny =
                        cell &&
                        (cell.morning.length > 0 ||
                          cell.afternoon.length > 0 ||
                          cell.fullDay.length > 0);
                      if (!hasAny) return null;

                      return (
                        <div key={day.key} className="space-y-1.5">
                          <div className="text-xs font-bold text-slate-600">
                            {day.label}
                            {day.dateHint ? ` (${day.dateHint})` : ''}
                          </div>
                          <TaskChipsCell
                            staff={staff}
                            day={day}
                            searchQuery={searchQuery}
                            compact={false}
                            canEdit={canEdit}
                            onOpenDetail={() =>
                              setModalDetail({
                                staff,
                                day,
                                notesColumnLabel: data.notesColumnLabel,
                              })
                            }
                          />
                        </div>
                      );
                    })}
                    {data.notesColumnLabel && staff.notes && (
                      <div className="pt-2 border-t border-slate-100">
                        <div className="text-xs font-bold text-slate-600 mb-1">
                          {data.notesColumnLabel}
                        </div>
                        <div className="rounded-lg bg-[#F8FAFC] p-2.5 text-xs text-slate-700 whitespace-pre-line">
                          <HighlightText text={staff.notes} query={searchQuery} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {daysToShow.map((day, dIdx) => {
            const membersWithTasks = filteredStaff.filter((s) => {
              const cell = s.cellsByDay[day.key];
              return (
                cell &&
                (cell.morning.length > 0 ||
                  cell.afternoon.length > 0 ||
                  cell.fullDay.length > 0)
              );
            });

            return (
              <motion.section
                key={day.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: dIdx * 0.035 }}
                className="gov-card card-glow overflow-hidden"
              >
                <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-[#F8FAFC] px-5 py-3.5">
                  <h3 className="text-sm font-bold text-slate-900">
                    {day.label}
                    {day.dateHint && (
                      <span className="ml-2 font-normal text-slate-500 tabular-nums">
                        ({day.dateHint})
                      </span>
                    )}
                  </h3>
                  <span className="text-xs font-semibold text-[#0F766E] tabular-nums">
                    {membersWithTasks.length} cán bộ có lịch
                  </span>
                </div>

                {membersWithTasks.length === 0 ? (
                  <div className="px-5 py-6 text-sm text-slate-400">
                    Không có lịch công tác trong ngày này.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {membersWithTasks.map((staff) => {
                      const avatarTone = getAvatarTone(staff.name);
                      const initials = getVietnameseInitials(staff.name);
                      const leadershipLabel = getLeadershipLabel(staff);
                      const displayRole = getStaffDisplayRole(staff);

                      return (
                        <div
                          key={staff.id}
                          className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 px-5 py-4 hover:bg-slate-50/80 transition-all duration-200"
                        >
                          <div className="md:col-span-3 flex items-start gap-2.5">
                            <div
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${avatarTone.bg} ${avatarTone.text} ${avatarTone.ring}`}
                            >
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900">
                                <HighlightText text={staff.name} query={searchQuery} />
                              </div>
                              {leadershipLabel ? (
                                <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                                  {leadershipLabel}
                                </span>
                              ) : (
                                <div className="text-xs text-slate-500">{displayRole}</div>
                              )}
                            </div>
                          </div>
                          <div className="md:col-span-9">
                            <TaskChipsCell
                              staff={staff}
                              day={day}
                              searchQuery={searchQuery}
                              compact={false}
                              canEdit={canEdit}
                              onOpenDetail={() =>
                                setModalDetail({
                                  staff,
                                  day,
                                  notesColumnLabel: data.notesColumnLabel,
                                })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.section>
            );
          })}
        </div>
      )}

      <TaskDetailModal
        detail={modalDetail}
        canEdit={canEdit}
        isWeekOpen={isWeekOpen}
        onClose={() => setModalDetail(null)}
        onSaveCell={onSaveCell}
      />

      <ScheduleEditorModal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        staffList={data.staffList}
        dayColumns={data.dayColumns}
        notesColumnLabel={data.notesColumnLabel}
        initialStaffId={editorStaffId}
        initialColumnKey={editorColKey}
        onSave={onSaveCell}
      />
    </div>
  );
}
