import {
  CalendarDays,
  CalendarPlus,
  Landmark,
  Lock,
  LogOut,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  User,
  UserCog,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { ActiveTab, WeekInfo } from '../types/schedule';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  weeks: WeekInfo[];
  selectedWeek: string;
  isWeekOpen: boolean;
  onWeekChange: (week: string) => void;
  onRefresh: () => void;
  isLoadingWeeks: boolean;
  isLoadingData: boolean;
  isSyncingBackground?: boolean;
  isMutating?: boolean;
  hasError?: boolean;
  autoRefreshEnabled: boolean;
  onToggleAutoRefresh: () => void;
  autoRefreshIntervalSec: number;
  onChangeInterval: (sec: number) => void;
  secondsLeft: number;
  lastUpdatedAt: string;
  isAdmin: boolean;
  adminUsername: string | null;
  isTogglingWeek: boolean;
  onOpenAdminLogin: () => void;
  onAdminLogout: () => void;
  onToggleWeekOpen: () => void;
  onOpenCreateWeek: () => void;
  onOpenManageStaff: () => void;
  onOpenRenameWeek: () => void;
  onOpenDeleteWeek: () => void;
}

const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'schedule', label: 'Lịch làm việc tuần' },
  { id: 'analytics', label: 'Thống kê & Tổng hợp' },
  { id: 'document', label: 'Xem trước & Xuất văn bản' },
];

const INTERVAL_OPTIONS = [
  { value: 15, label: '15s' },
  { value: 30, label: '30s' },
  { value: 60, label: '1p' },
  { value: 180, label: '3p' },
];

export function TopBar({
  activeTab,
  onTabChange,
  weeks,
  selectedWeek,
  isWeekOpen,
  onWeekChange,
  onRefresh,
  isLoadingWeeks,
  isLoadingData,
  isSyncingBackground = false,
  isMutating = false,
  hasError = false,
  autoRefreshEnabled,
  onToggleAutoRefresh,
  autoRefreshIntervalSec,
  onChangeInterval,
  secondsLeft,
  lastUpdatedAt,
  isAdmin,
  adminUsername,
  isTogglingWeek,
  onOpenAdminLogin,
  onAdminLogout,
  onToggleWeekOpen,
  onOpenCreateWeek,
  onOpenManageStaff,
  onOpenRenameWeek,
  onOpenDeleteWeek,
}: TopBarProps) {
  const isBusy = isLoadingWeeks || isLoadingData || isMutating;
  const isSpinning = isLoadingWeeks || isLoadingData || isSyncingBackground;

  return (
    <>
      {/* Top Developer Credit Strip + Admin Status (pinned on scroll) */}
      <div className="no-print sticky top-0 z-50 bg-[#0F4C5C] text-white border-b border-[#0B3945] shadow-[0_2px_10px_-2px_rgba(11,57,69,0.28)]">
        <div className="max-w-[1640px] mx-auto px-3 sm:px-5 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] font-medium text-teal-50/95 leading-snug inline-flex flex-wrap items-center gap-x-1">
            <span>Phát triển bởi:</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <User className="h-3.5 w-3.5 shrink-0 text-teal-200" aria-hidden="true" />
              <span>Nguyễn Văn Tâm,</span>
            </span>
            <span>Chuyên viên Phòng Văn hóa - Xã hội xã Cù Lao Giêng, tỉnh An Giang</span>
          </p>

          <div className="flex items-center gap-2">
            {isAdmin ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                  <span>Chế độ Quản trị{adminUsername ? ` (${adminUsername})` : ''}</span>
                </span>
                <button
                  type="button"
                  onClick={onAdminLogout}
                  className="btn-glow-header inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="btn-glow-header inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-teal-200" aria-hidden="true" />
                <span>Đăng nhập quản trị</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <header className="no-print bg-white border-b border-[#C3D5E3] shadow-[0_6px_24px_-6px_rgba(15,76,92,0.12)]">

      {/* Main Executive Masthead */}
      <div className="max-w-[1640px] mx-auto px-3 sm:px-5 lg:px-6 py-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Agency Emblem + Title */}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F4C5C] to-[#0D9488] text-white shadow-sm">
              <Landmark className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-[13.5px] sm:text-[16.5px] lg:text-[18.5px] font-extrabold tracking-wide text-[#0F4C5C] uppercase leading-tight break-words">
                <span>UBND XÃ CÙ LAO GIÊNG</span>
                <span className="mx-1.5 text-[#0D9488]" aria-hidden="true">•</span>
                <span>PHÒNG VĂN HÓA - XÃ HỘI</span>
              </div>
              <h1 className="mt-0.5 font-display text-[13px] sm:text-[15px] font-semibold tracking-tight text-[#334155] leading-snug break-words">
                Hệ thống Quản lý &amp; Tổng hợp Lịch công tác tuần
              </h1>
            </div>
          </div>

          {/* Right Controls: Week Selector + Lock Status + Admin Toggle + Refresh */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative flex items-center">
              <CalendarDays
                className="pointer-events-none absolute left-3 h-4 w-4 text-[#0F4C5C]"
                aria-hidden="true"
              />
              <label htmlFor="week-selector" className="sr-only">
                Chọn tuần công tác
              </label>
              <select
                id="week-selector"
                value={selectedWeek}
                onChange={(e) => onWeekChange(e.target.value)}
                disabled={isBusy || weeks.length === 0}
                className="field-glow h-9.5 max-w-[235px] sm:max-w-[275px] truncate rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pl-9 pr-3 text-sm font-semibold text-[#0F172A] disabled:opacity-60"
              >
                {isLoadingWeeks && weeks.length === 0 ? (
                  <option value="">Đang tải danh sách tuần...</option>
                ) : weeks.length === 0 ? (
                  <option value="">Chưa có dữ liệu tuần</option>
                ) : (
                  weeks.map((week) => (
                    <option key={week.name} value={week.name}>
                      {week.name} {week.isOpen ? '• Đang mở' : '• Đã khóa'}
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedWeek && (
              <span
                className={`inline-flex h-9.5 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
                  isWeekOpen
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-slate-100 border-slate-300/90 text-slate-700'
                }`}
              >
                {isWeekOpen ? (
                  <>
                    <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>Đang mở nhập liệu</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
                    <span>Đang khóa nhập liệu</span>
                  </>
                )}
              </span>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isBusy}
              title="Làm mới dữ liệu từ Google Sheet"
              className="btn-glow-primary inline-flex h-9.5 items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-sm hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <RefreshCw
                className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Làm mới dữ liệu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs + Unified Compact Auto-Refresh Status */}
      <div className="border-t border-[#D5E0EC] bg-gradient-to-r from-[#EEF6F8] via-[#F7FAFC] to-[#EEF7F6]">
        <div className="max-w-[1640px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <nav
            aria-label="Chức năng chính"
            className="no-scrollbar inline-flex flex-wrap sm:flex-nowrap items-center gap-1.5 rounded-full bg-[#E2ECF2] border border-[#C3D5E3] p-1 shadow-inner"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative z-10 rounded-full px-3.5 sm:px-4 py-1.5 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] ${
                    isActive
                      ? 'text-white font-semibold hover:-translate-y-0.5 hover:brightness-110'
                      : 'pill-glow border border-transparent text-[#334155] font-medium'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 -z-10 rounded-full bg-[#0F4C5C] shadow-[0_6px_16px_-2px_rgba(15,76,92,0.42),0_0_0_2px_rgba(13,148,136,0.22)]"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Unified Compact Auto-Refresh Status Bar */}
          <div className="field-glow inline-flex flex-wrap items-center gap-2.5 rounded-full bg-white border border-[#C3D5E3] px-3.5 py-1 text-xs text-[#334155] shadow-xs self-start lg:self-auto">
            <button
              type="button"
              role="switch"
              aria-checked={autoRefreshEnabled}
              onClick={onToggleAutoRefresh}
              className="inline-flex items-center gap-2 rounded-full px-1.5 py-0.5 -ml-1.5 font-medium text-[#334155] hover:bg-teal-50/80 hover:text-[#0F4C5C] whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
            >
              <span
                aria-hidden="true"
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors duration-200 ${
                  autoRefreshEnabled
                    ? 'bg-[#0D9488] justify-end'
                    : 'bg-slate-300 justify-start'
                }`}
              >
                <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
              </span>
              <span>
                Tự làm mới:{' '}
                <strong className={autoRefreshEnabled ? 'text-[#0F766E]' : 'text-slate-500'}>
                  {autoRefreshEnabled ? 'Bật' : 'Tắt'}
                </strong>
              </span>
            </button>

            {autoRefreshEnabled && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  |
                </span>
                <label htmlFor="auto-refresh-interval" className="sr-only">
                  Chu kỳ tự động làm mới
                </label>
                <select
                  id="auto-refresh-interval"
                  value={autoRefreshIntervalSec}
                  onChange={(e) => onChangeInterval(Number(e.target.value))}
                  className="bg-transparent text-xs font-semibold text-[#0F4C5C] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded"
                >
                  {INTERVAL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Mỗi {opt.label}
                    </option>
                  ))}
                </select>
              </>
            )}

            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>

            <span className="tabular-nums text-[11px] font-medium text-slate-600 whitespace-nowrap">
              {isSyncingBackground ? (
                <span className="inline-flex items-center gap-1 text-[#0F4C5C] font-semibold">
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Đang đồng bộ...
                </span>
              ) : hasError && autoRefreshEnabled ? (
                <span className="text-rose-600 font-semibold">Tạm dừng do lỗi kết nối</span>
              ) : (
                <>
                  {lastUpdatedAt ? `Đồng bộ ${lastUpdatedAt}` : 'Sẵn sàng'}
                  {autoRefreshEnabled && !isBusy ? ` (${secondsLeft}s)` : ''}
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Admin Controls Strip (shown strictly when Admin is authenticated) */}
      {isAdmin && (
        <div className="border-t border-amber-200/90 bg-gradient-to-r from-amber-50/90 via-[#FFFBF0] to-teal-50/70">
          <div className="max-w-[1640px] mx-auto px-3 sm:px-5 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
              <ShieldCheck className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Khu vực Quản trị</span>
              {selectedWeek && (
                <span className="hidden sm:inline font-medium text-amber-800/80">
                  · Tuần đang chọn: <strong className="text-[#0F4C5C]">{selectedWeek}</strong>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCreateWeek}
                disabled={isBusy}
                className="btn-glow-teal inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-teal-700/80 bg-[#0D9488] px-3.5 text-xs font-semibold text-white whitespace-nowrap shadow-xs hover:bg-[#0F766E] disabled:opacity-60"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Thêm tuần mới</span>
              </button>

              {selectedWeek && (
                <button
                  type="button"
                  onClick={onOpenRenameWeek}
                  disabled={isBusy}
                  className="btn-glow-neutral inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#0F4C5C] whitespace-nowrap shadow-xs disabled:opacity-60"
                >
                  <PencilLine className="h-3.5 w-3.5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
                  <span>Sửa tên tuần</span>
                </button>
              )}

              {selectedWeek && (
                <button
                  type="button"
                  onClick={onOpenManageStaff}
                  disabled={isBusy}
                  className="btn-glow-neutral inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#0F4C5C] whitespace-nowrap shadow-xs disabled:opacity-60"
                >
                  <UserCog className="h-3.5 w-3.5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
                  <span>Quản lý cán bộ</span>
                </button>
              )}

              {selectedWeek && (
                <button
                  type="button"
                  onClick={onToggleWeekOpen}
                  disabled={isTogglingWeek || isBusy}
                  className={`inline-flex h-8.5 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shadow-xs disabled:opacity-60 ${
                    isWeekOpen
                      ? 'btn-glow-rose border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                      : 'btn-glow-primary border-[#0F4C5C] bg-[#0F4C5C] text-white hover:bg-[#115E59]'
                  }`}
                >
                  {isWeekOpen ? (
                    <>
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{isTogglingWeek ? 'Đang xử lý...' : 'Tắt nhập liệu tuần này'}</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{isTogglingWeek ? 'Đang xử lý...' : 'Bật nhập liệu tuần này'}</span>
                    </>
                  )}
                </button>
              )}

              {selectedWeek && (
                <button
                  type="button"
                  onClick={onOpenDeleteWeek}
                  disabled={isBusy}
                  className="btn-glow-rose inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 whitespace-nowrap shadow-xs hover:bg-rose-100 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Xóa tuần</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      </header>
    </>
  );
}
