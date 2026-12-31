import { CalendarCheck2, CheckCircle2, ClipboardList, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { ParsedSheetData } from '../types/schedule';

interface KpiSummaryCardsProps {
  data: ParsedSheetData;
  selectedWeek: string;
}

function AnimatedNumber({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const start = displayValue;
    const end = value;
    if (start === end) return;

    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <>{displayValue}</>;
}

export function KpiSummaryCards({ data, selectedWeek }: KpiSummaryCardsProps) {
  const totalStaff = data.staffList.length;
  const standardUnitSize = totalStaff > 0 ? totalStaff : 11;
  const activeMembers = data.staffList.filter((s) => s.taskCount > 0).length;
  const totalTasks = data.allTasks.length;
  const completionPct =
    standardUnitSize > 0 ? Math.round((activeMembers / standardUnitSize) * 100) : 0;

  return (
    <div className="no-print grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* KPI 1: Tuần công tác đang xem */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0 }}
        className="card-glow rounded-2xl bg-white border border-[#C3D5E3] shadow-[0_6px_20px_-5px_rgba(15,76,92,0.10),0_2px_6px_-1px_rgba(15,76,92,0.05)] p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-600">Tuần công tác đang xem</div>
            <div
              className="mt-2 font-display text-base sm:text-[17px] font-bold tracking-tight text-[#0F172A] line-clamp-2"
              title={selectedWeek}
            >
              {selectedWeek || 'Đang cập nhật'}
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 ring-1 ring-amber-300/80">
            <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>Nguồn dữ liệu</span>
          <span className="font-semibold text-[#0F766E]">Đồng bộ trực tiếp</span>
        </div>
      </motion.div>

      {/* KPI 2: Nhân sự Phòng VH-XH */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.04 }}
        className="card-glow rounded-2xl bg-white border border-[#C3D5E3] shadow-[0_6px_20px_-5px_rgba(15,76,92,0.10),0_2px_6px_-1px_rgba(15,76,92,0.05)] p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-600">Nhân sự Phòng VH-XH</div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F4C5C] tabular-nums">
                <AnimatedNumber value={standardUnitSize} />
              </span>
              <span className="text-xs font-medium text-slate-600">cán bộ, công chức</span>
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F4C5C]/12 text-[#0F4C5C] ring-1 ring-[#0F4C5C]/25">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>Đã có lịch tuần</span>
          <span className="font-bold text-[#0F172A]">
            {activeMembers} / {standardUnitSize} thành viên
          </span>
        </div>
      </motion.div>

      {/* KPI 3: Tổng số đầu việc trong tuần */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.08 }}
        className="card-glow rounded-2xl bg-white border border-[#C3D5E3] shadow-[0_6px_20px_-5px_rgba(15,76,92,0.10),0_2px_6px_-1px_rgba(15,76,92,0.05)] p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-600">Tổng số đầu việc trong tuần</div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0369A1] tabular-nums">
                <AnimatedNumber value={totalTasks} />
              </span>
              <span className="text-xs font-medium text-slate-600">lượt công tác</span>
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[#0369A1] ring-1 ring-sky-300/80">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>Trung bình / người</span>
          <span className="font-bold text-[#0F172A]">
            {standardUnitSize > 0 ? (totalTasks / standardUnitSize).toFixed(1) : '0'} đầu việc
          </span>
        </div>
      </motion.div>

      {/* KPI 4: Tiến độ nhập lịch */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.12 }}
        className="card-glow rounded-2xl bg-white border border-[#C3D5E3] shadow-[0_6px_20px_-5px_rgba(15,76,92,0.10),0_2px_6px_-1px_rgba(15,76,92,0.05)] p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-600">Tiến độ nhập lịch</div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0D9488] tabular-nums">
                <AnimatedNumber value={completionPct} />%
              </span>
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                ({activeMembers}/{standardUnitSize})
              </span>
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-[#0F766E] ring-1 ring-teal-300/80">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-3.5 space-y-1.5">
          <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${completionPct}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-[#0F4C5C] to-[#0D9488]"
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
