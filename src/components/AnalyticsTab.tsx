import { Award, CheckCircle2, Clock, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import type { ParsedSheetData } from '../types/schedule';
import { ALL_DAYS_ORDER } from '../utils/sheetParser';
import {
  getAvatarTone,
  getLeadershipLabel,
  getStaffDisplayRole,
  getVietnameseInitials,
} from '../utils/taskStyles';

interface AnalyticsTabProps {
  data: ParsedSheetData;
  onInspectStaff: (staffId: string) => void;
}

export function AnalyticsTab({ data, onInspectStaff }: AnalyticsTabProps) {
  const [hoveredStaffId, setHoveredStaffId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalStaff = data.staffList.length;
    const standardUnitSize = totalStaff >= 11 ? totalStaff : 11;
    const totalTasks = data.allTasks.length;
    const activeMembers = data.staffList.filter((s) => s.taskCount > 0).length;

    const sortedByTasks = [...data.staffList].sort((a, b) => b.taskCount - a.taskCount);
    const topStaff = sortedByTasks[0] && sortedByTasks[0].taskCount > 0 ? sortedByTasks[0] : null;
    const maxTasks = topStaff ? topStaff.taskCount : 1;

    const dayCounts = (data.dayColumns.length > 0 ? data.dayColumns : ALL_DAYS_ORDER.slice(0, 6)).map(
      (day) => {
        const count = data.allTasks.filter((t) => t.dayKey === day.key).length;
        const dateHint =
          'dateHint' in day && typeof day.dateHint === 'string' ? day.dateHint : '';
        return {
          key: day.key,
          label: day.label,
          dateHint,
          count,
        };
      },
    );

    const maxDayCount = Math.max(1, ...dayCounts.map((d) => d.count));

    return {
      totalStaff,
      standardUnitSize,
      totalTasks,
      activeMembers,
      sortedByTasks,
      topStaff,
      maxTasks,
      dayCounts,
      maxDayCount,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 gov-card p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Biểu đồ số lượt công tác theo cán bộ, công chức
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Di chuột vào từng cột để xem chi tiết, nhấn để chuyển đến lịch làm việc
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-xs bg-gradient-to-b from-[#0D9488] to-[#0F3D5E]"
                  aria-hidden="true"
                />
                Tổng lượt công tác
              </span>
            </div>
          </div>

          {data.staffList.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Chưa có dữ liệu cán bộ để thống kê.
            </div>
          ) : (
            <div className="mt-6 flex-1 overflow-x-auto">
              <div className="min-w-[580px]">
                <div className="relative h-72 flex items-end gap-2 sm:gap-3 pt-12 pb-2 border-b border-slate-200">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-12 bottom-2 flex flex-col justify-between"
                  >
                    {[0, 1, 2, 3].map((step) => (
                      <div key={step} className="w-full border-t border-dashed border-slate-100" />
                    ))}
                  </div>

                  {data.staffList.map((staff, idx) => {
                    const morningCount = staff.tasks.filter((t) => t.session === 'Sáng').length;
                    const afternoonCount = staff.tasks.filter(
                      (t) => t.session === 'Chiều' || t.session === 'Tối',
                    ).length;
                    const otherCount = staff.taskCount - morningCount - afternoonCount;
                    const totalHeightPct =
                      stats.maxTasks > 0 ? Math.round((staff.taskCount / stats.maxTasks) * 100) : 0;
                    const isHovered = hoveredStaffId === staff.id;

                    return (
                      <button
                        key={staff.id}
                        type="button"
                        onClick={() => onInspectStaff(staff.id)}
                        onMouseEnter={() => setHoveredStaffId(staff.id)}
                        onMouseLeave={() => setHoveredStaffId(null)}
                        onFocus={() => setHoveredStaffId(staff.id)}
                        onBlur={() => setHoveredStaffId(null)}
                        className="group relative flex-1 flex flex-col items-center justify-end h-full focus-visible:outline-none"
                      >
                        {isHovered && (
                          <div className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 z-20 w-44 rounded-xl bg-slate-900 px-3 py-2 text-left text-[11px] text-white shadow-lg">
                            <div className="font-semibold truncate">{staff.name}</div>
                            <div className="mt-1 text-slate-300 tabular-nums space-y-0.5">
                              <div>Tổng: {staff.taskCount} đầu việc</div>
                              {(morningCount > 0 || afternoonCount > 0) && (
                                <div>
                                  Sáng: {morningCount} · Chiều: {afternoonCount}
                                  {otherCount > 0 ? ` · Khác: ${otherCount}` : ''}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <span className="mb-1.5 text-xs font-bold text-slate-700 tabular-nums group-hover:text-[#0F3D5E] transition-colors duration-200">
                          {staff.taskCount}
                        </span>
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.4, delay: Math.min(idx * 0.03, 0.3) }}
                          style={{
                            height: `${Math.max(staff.taskCount > 0 ? 12 : 4, totalHeightPct)}%`,
                            transformOrigin: 'bottom',
                          }}
                          className={`w-full max-w-[40px] rounded-t-xl transition-all duration-200 ${
                            staff.taskCount > 0
                              ? 'bg-gradient-to-t from-[#0F4C5C] via-[#0D9488] to-[#2DD4BF] group-hover:brightness-110 group-hover:shadow-[0_0_16px_rgba(13,148,136,0.45)]'
                              : 'bg-rose-200/70 group-hover:bg-rose-300/80'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-start gap-2 sm:gap-3 pt-2.5">
                  {data.staffList.map((staff) => {
                    const parts = staff.name.trim().split(/\s+/);
                    const shortName =
                      parts.length >= 2
                        ? `${parts[parts.length - 2]} ${parts[parts.length - 1]}`
                        : staff.name;

                    return (
                      <div key={staff.id} className="flex-1 text-center px-0.5">
                        <div
                          className="text-[11px] font-medium text-slate-600 leading-tight break-words"
                          title={staff.name}
                        >
                          {shortName}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Top Staff Ranking */}
        <section className="lg:col-span-4 gov-card p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Xếp hạng khối lượng tuần
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Top cán bộ có nhiều đầu việc nhất
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>

          <div className="mt-4 space-y-2.5 flex-1">
            {stats.sortedByTasks.slice(0, 5).map((staff, rankIdx) => {
              const tone = getAvatarTone(staff.name);
              const initials = getVietnameseInitials(staff.name);
              const barPct =
                stats.maxTasks > 0 ? Math.round((staff.taskCount / stats.maxTasks) * 100) : 0;

              return (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => onInspectStaff(staff.id)}
                  className="cell-glow w-full text-left rounded-xl border border-transparent p-2.5 flex items-center gap-3 group"
                >
                  <span
                    className={`w-6 text-center text-xs font-bold tabular-nums ${
                      rankIdx === 0
                        ? 'text-[#B45309]'
                        : rankIdx === 1
                          ? 'text-slate-600'
                          : 'text-slate-400'
                    }`}
                  >
                    #{rankIdx + 1}
                  </span>

                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${tone.bg} ${tone.text} ${tone.ring}`}
                  >
                    {initials}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate group-hover:text-[#0F3D5E] transition-colors duration-200">
                        {staff.name}
                      </span>
                      <span className="text-xs font-bold text-[#0F766E] tabular-nums shrink-0">
                        {staff.taskCount} việc
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0F3D5E] to-[#0D9488]"
                        style={{ width: `${staff.taskCount > 0 ? Math.max(8, barPct) : 0}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Density by Day */}
      <section className="gov-card p-5 sm:p-6">
        <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
          <h2 className="text-base font-bold text-slate-900">
            Mật độ công việc theo từng ngày trong tuần
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Tổng cộng {stats.totalTasks} đầu việc toàn phòng
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stats.dayCounts.map((day) => {
            const pct = Math.round((day.count / stats.maxDayCount) * 100);
            return (
              <div
                key={day.key}
                className="card-glow rounded-xl border border-[#D5E0EC] bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-slate-800">
                    {day.label}
                    {day.dateHint ? (
                      <span className="ml-1.5 text-xs font-normal text-slate-400 tabular-nums">
                        ({day.dateHint})
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs font-bold text-[#0F3D5E] tabular-nums">
                    {day.count} việc
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0F3D5E] to-[#0284C7] transition-all duration-300"
                    style={{ width: `${day.count > 0 ? Math.max(5, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Detailed Staff Table */}
      <section className="gov-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 px-5 sm:px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Bảng tổng hợp khối lượng công tác từng thành viên
          </h2>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {stats.activeMembers} / {stats.standardUnitSize} cán bộ đã nhập lịch
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-bold text-slate-600">
                <th className="w-14 px-4 py-3.5 text-center">STT</th>
                <th className="px-4 py-3.5">Họ và tên</th>
                <th className="px-4 py-3.5">Chức danh / Nhiệm vụ</th>
                <th className="px-4 py-3.5 text-right">Buổi Sáng</th>
                <th className="px-4 py-3.5 text-right">Buổi Chiều</th>
                <th className="px-4 py-3.5 text-right">Tổng đầu việc</th>
                <th className="px-4 py-3.5">Trạng thái nhập liệu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.staffList.map((staff, idx) => {
                const morningCount = staff.tasks.filter((t) => t.session === 'Sáng').length;
                const afternoonCount = staff.tasks.filter(
                  (t) => t.session === 'Chiều' || t.session === 'Tối',
                ).length;
                const tone = getAvatarTone(staff.name);
                const initials = getVietnameseInitials(staff.name);
                const leadershipLabel = getLeadershipLabel(staff);
                const displayRole = getStaffDisplayRole(staff);

                return (
                  <tr key={staff.id} className="hover:bg-slate-50/90 transition-all duration-200">
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-500 tabular-nums">
                      {staff.stt || idx + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <button
                        type="button"
                        onClick={() => onInspectStaff(staff.id)}
                        className="inline-flex items-center gap-2.5 text-left hover:text-[#0F3D5E] transition-colors duration-200 focus-visible:outline-none focus-visible:underline"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${tone.bg} ${tone.text} ${tone.ring}`}
                        >
                          {initials}
                        </span>
                        <span className="font-semibold">{staff.name}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {leadershipLabel ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                          <Award className="h-3 w-3 text-[#B45309]" aria-hidden="true" />
                          {leadershipLabel}
                        </span>
                      ) : (
                        <span className="text-slate-600">{displayRole}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {morningCount}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {afternoonCount}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                      {staff.taskCount}
                    </td>
                    <td className="px-4 py-3">
                      {staff.hasSchedule ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E]">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Đã nhập đủ lịch
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-rose-600">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Chưa nhập lịch
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
