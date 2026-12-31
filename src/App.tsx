import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AnalyticsTab } from './components/AnalyticsTab';
import { CreateWeekModal } from './components/CreateWeekModal';
import { DeleteWeekModal } from './components/DeleteWeekModal';
import { DocumentPreviewTab } from './components/DocumentPreviewTab';
import { ErrorBanner } from './components/ErrorBanner';
import { KpiSummaryCards } from './components/KpiSummaryCards';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { ManageStaffModal } from './components/ManageStaffModal';
import { RenameWeekModal } from './components/RenameWeekModal';
import { TopBar } from './components/TopBar';
import { WeeklyScheduleTab } from './components/WeeklyScheduleTab';
import {
  createWeekInSheet,
  deleteWeekInSheet,
  fetchSheetData,
  fetchWeeksList,
  GasApiError,
  logoutAdminAccount,
  manageStaffInSheet,
  renameWeekInSheet,
  saveScheduleToSheet,
  toggleWeekOpenState,
} from './services/gasApi';
import type { ActiveTab, WeekInfo } from './types/schedule';
import { parseSheetRows } from './utils/sheetParser';

const STORAGE_AUTO_REFRESH_KEY = 'vhxh_auto_refresh_enabled';
const STORAGE_INTERVAL_KEY = 'vhxh_auto_refresh_interval_sec';

interface ToastBanner {
  id: number;
  type: 'success' | 'error';
  text: string;
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('schedule');
  const [weeks, setWeeks] = useState<WeekInfo[]>([]);
  const [selectedWeek, setSelectedWeek] = useState<string>('');
  const [selectedWeekOpen, setSelectedWeekOpen] = useState<boolean>(false);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [isLoadingWeeks, setIsLoadingWeeks] = useState<boolean>(true);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [isSyncingBackground, setIsSyncingBackground] = useState<boolean>(false);
  const [error, setError] = useState<Error | GasApiError | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');

  // Admin auth token held strictly in React state (memory only)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState<boolean>(false);
  const [isCreateWeekOpen, setIsCreateWeekOpen] = useState<boolean>(false);
  const [isManageStaffOpen, setIsManageStaffOpen] = useState<boolean>(false);
  const [isRenameWeekOpen, setIsRenameWeekOpen] = useState<boolean>(false);
  const [isDeleteWeekOpen, setIsDeleteWeekOpen] = useState<boolean>(false);
  const [isTogglingWeek, setIsTogglingWeek] = useState<boolean>(false);
  const [isSavingSchedule, setIsSavingSchedule] = useState<boolean>(false);
  const [isAdminMutating, setIsAdminMutating] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTO_REFRESH_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const [autoRefreshIntervalSec, setAutoRefreshIntervalSec] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_INTERVAL_KEY));
      return [15, 30, 60, 180].includes(saved) ? saved : 30;
    } catch {
      return 30;
    }
  });

  const [secondsLeft, setSecondsLeft] = useState<number>(autoRefreshIntervalSec);

  // Concurrency locks and stable refs to prevent infinite re-render/fetch loops
  const isFetchingRef = useRef<boolean>(false);
  const isMutatingRef = useRef<boolean>(false);
  const requestSeqRef = useRef<number>(0);
  const hasInitializedRef = useRef<boolean>(false);
  const rawRowsSignatureRef = useRef<string>('');
  const weeksSignatureRef = useRef<string>('');
  const weeksRef = useRef<WeekInfo[]>([]);
  const selectedWeekRef = useRef<string>('');
  const errorRef = useRef<Error | GasApiError | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    weeksRef.current = weeks;
  }, [weeks]);

  useEffect(() => {
    selectedWeekRef.current = selectedWeek;
  }, [selectedWeek]);

  useEffect(() => {
    errorRef.current = error;
  }, [error]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast((prev) => {
      if (prev && prev.type === type && prev.text === text) {
        return prev;
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = Date.now();
      toastTimerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 5500);
      return { id, type, text };
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTO_REFRESH_KEY, String(autoRefreshEnabled));
    } catch {
      // ignore storage errors
    }
  }, [autoRefreshEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INTERVAL_KEY, String(autoRefreshIntervalSec));
    } catch {
      // ignore storage errors
    }
    setSecondsLeft(autoRefreshIntervalSec);
  }, [autoRefreshIntervalSec]);

  const loadWeekSheet = useCallback(async (weekName: string, knownList?: WeekInfo[]) => {
    if (!weekName) return;
    const reqId = ++requestSeqRef.current;
    isFetchingRef.current = true;
    setIsLoadingData(true);
    setError(null);

    try {
      const result = await fetchSheetData(weekName);
      if (reqId !== requestSeqRef.current) return;

      rawRowsSignatureRef.current = JSON.stringify(result.rows);
      setRawRows(result.rows);
      setSelectedStaffId('all');
      setLastUpdatedAt(formatTimeNow());

      if (typeof result.isOpen === 'boolean') {
        const nextOpen = result.isOpen;
        setSelectedWeekOpen(nextOpen);
        setWeeks((prev) => {
          let changed = false;
          const next = prev.map((w) => {
            if (w.name === weekName && w.isOpen !== nextOpen) {
              changed = true;
              return { ...w, isOpen: nextOpen };
            }
            return w;
          });
          if (changed) {
            weeksSignatureRef.current = JSON.stringify(next);
          }
          return changed ? next : prev;
        });
      } else {
        const listToCheck = knownList || weeksRef.current;
        const match = listToCheck.find((w) => w.name === weekName);
        setSelectedWeekOpen(match?.isOpen ?? false);
      }
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setError(
        err instanceof Error ? err : new Error('Lỗi không xác định khi tải dữ liệu tuần.'),
      );
    } finally {
      if (reqId === requestSeqRef.current) {
        isFetchingRef.current = false;
        setIsLoadingData(false);
      }
    }
  }, []);

  const loadInitialWeeks = useCallback(async () => {
    if (isFetchingRef.current || isMutatingRef.current) return;
    isFetchingRef.current = true;
    setIsLoadingWeeks(true);
    setError(null);

    try {
      const weeksList = await fetchWeeksList();
      weeksSignatureRef.current = JSON.stringify(weeksList);
      weeksRef.current = weeksList;
      setWeeks(weeksList);

      if (weeksList.length > 0) {
        const currentStillExists =
          selectedWeekRef.current &&
          weeksList.find((w) => w.name === selectedWeekRef.current);
        const targetWeek = currentStillExists || weeksList[0];
        setSelectedWeek(targetWeek.name);
        setSelectedWeekOpen(targetWeek.isOpen);
        await loadWeekSheet(targetWeek.name, weeksList);
      } else {
        setSelectedWeek('');
        setSelectedWeekOpen(false);
        rawRowsSignatureRef.current = '';
        setRawRows([]);
        isFetchingRef.current = false;
      }
    } catch (err) {
      isFetchingRef.current = false;
      setError(err instanceof Error ? err : new Error('Không thể lấy danh sách tuần.'));
    } finally {
      setIsLoadingWeeks(false);
    }
  }, [loadWeekSheet]);

  const performSilentSync = useCallback(async () => {
    if (
      isFetchingRef.current ||
      isMutatingRef.current ||
      errorRef.current !== null ||
      isLoadingWeeks ||
      isLoadingData
    ) {
      return;
    }

    const reqId = ++requestSeqRef.current;
    isFetchingRef.current = true;
    setIsSyncingBackground(true);

    try {
      const weeksList = await fetchWeeksList();
      if (reqId !== requestSeqRef.current || isMutatingRef.current) return;

      const nextWeeksSig = JSON.stringify(weeksList);
      if (nextWeeksSig !== weeksSignatureRef.current) {
        weeksSignatureRef.current = nextWeeksSig;
        weeksRef.current = weeksList;
        setWeeks(weeksList);
      }

      const currentMatch = weeksList.find((w) => w.name === selectedWeekRef.current);
      const targetWeekObj = currentMatch || weeksList[0] || null;

      if (targetWeekObj) {
        if (targetWeekObj.name !== selectedWeekRef.current) {
          setSelectedWeek(targetWeekObj.name);
        }
        const result = await fetchSheetData(targetWeekObj.name);
        if (reqId !== requestSeqRef.current || isMutatingRef.current) return;

        const nextRowsSig = JSON.stringify(result.rows);
        if (nextRowsSig !== rawRowsSignatureRef.current) {
          rawRowsSignatureRef.current = nextRowsSig;
          setRawRows(result.rows);
        }
        const effectiveOpen =
          typeof result.isOpen === 'boolean' ? result.isOpen : targetWeekObj.isOpen;
        setSelectedWeekOpen(effectiveOpen);
        setLastUpdatedAt(formatTimeNow());
      }
    } catch {
      // Preserve currently displayed state without triggering error loops during silent polling
    } finally {
      if (reqId === requestSeqRef.current) {
        isFetchingRef.current = false;
      }
      setIsSyncingBackground(false);
      setSecondsLeft(autoRefreshIntervalSec);
    }
  }, [autoRefreshIntervalSec, isLoadingData, isLoadingWeeks]);

  // Run initial load strictly once on mount
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    void loadInitialWeeks();
  }, [loadInitialWeeks]);

  const isMutating = isTogglingWeek || isSavingSchedule || isAdminMutating;

  // Auto-refresh countdown only ticks when idle (not fetching, not mutating, no active error)
  useEffect(() => {
    if (!autoRefreshEnabled || isLoadingWeeks || isLoadingData || isMutating || error !== null) {
      return;
    }

    const timer = window.setInterval(() => {
      if (
        document.visibilityState !== 'visible' ||
        isFetchingRef.current ||
        isMutatingRef.current ||
        errorRef.current !== null
      ) {
        return;
      }

      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void performSilentSync();
          return autoRefreshIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    autoRefreshEnabled,
    autoRefreshIntervalSec,
    isLoadingData,
    isLoadingWeeks,
    isMutating,
    error,
    performSilentSync,
  ]);

  useEffect(() => {
    if (!autoRefreshEnabled || error !== null) return;

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        !isFetchingRef.current &&
        !isMutatingRef.current &&
        errorRef.current === null
      ) {
        void performSilentSync();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [autoRefreshEnabled, error, performSilentSync]);

  const handleWeekChange = (weekName: string) => {
    if (isFetchingRef.current || isMutatingRef.current) return;
    setSelectedWeek(weekName);
    const found = weeksRef.current.find((w) => w.name === weekName);
    setSelectedWeekOpen(found?.isOpen ?? false);
    setSecondsLeft(autoRefreshIntervalSec);
    void loadWeekSheet(weekName, weeksRef.current);
  };

  const handleRefresh = () => {
    if (isFetchingRef.current || isMutatingRef.current) return;
    setSecondsLeft(autoRefreshIntervalSec);
    void loadInitialWeeks();
  };

  const handleToggleAutoRefresh = () => {
    setAutoRefreshEnabled((prev) => {
      const next = !prev;
      if (next) {
        setSecondsLeft(autoRefreshIntervalSec);
      }
      return next;
    });
  };

  const handleAdminAuthenticated = (token: string, username: string) => {
    setAdminToken(token);
    setAdminUsername(username);
    showToast('success', `Đã đăng nhập chế độ Quản trị viên (${username}).`);
  };

  const handleAdminLogout = () => {
    void logoutAdminAccount(adminToken);
    setAdminToken(null);
    setAdminUsername(null);
    setIsCreateWeekOpen(false);
    setIsManageStaffOpen(false);
    setIsRenameWeekOpen(false);
    setIsDeleteWeekOpen(false);
    showToast('success', 'Đã đăng xuất khỏi chế độ Quản trị viên.');
  };

  const handleToggleWeekOpen = async () => {
    if (!adminToken || !selectedWeek || isFetchingRef.current || isMutatingRef.current) {
      return;
    }
    const nextOpen = !selectedWeekOpen;
    isMutatingRef.current = true;
    setIsTogglingWeek(true);

    try {
      const res = await toggleWeekOpenState(selectedWeek, nextOpen, adminToken);
      const confirmedOpen = typeof res.isOpen === 'boolean' ? res.isOpen : nextOpen;
      setSelectedWeekOpen(confirmedOpen);
      setWeeks((prev) => {
        const updated = prev.map((w) =>
          w.name === selectedWeek ? { ...w, isOpen: confirmedOpen } : w,
        );
        weeksSignatureRef.current = JSON.stringify(updated);
        weeksRef.current = updated;
        return updated;
      });
      setSecondsLeft(autoRefreshIntervalSec);
      showToast(
        'success',
        confirmedOpen
          ? `Đã BẬT quyền nhập liệu cho tuần "${selectedWeek}".`
          : `Đã TẮT (khóa) quyền nhập liệu cho tuần "${selectedWeek}".`,
      );
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'UNAUTHORIZED') {
        setAdminToken(null);
        setAdminUsername(null);
      }
      const message =
        err instanceof Error ? err.message : 'Không thể thay đổi trạng thái tuần.';
      showToast('error', message);
    } finally {
      isMutatingRef.current = false;
      setIsTogglingWeek(false);
    }
  };

  const handleSaveSchedule = async (params: {
    staffName: string;
    dayColumn: string;
    content: string;
  }) => {
    if (!selectedWeek || isMutatingRef.current) return;
    isMutatingRef.current = true;
    setIsSavingSchedule(true);

    try {
      const saveResult = await saveScheduleToSheet({
        sheet: selectedWeek,
        staffName: params.staffName,
        dayColumn: params.dayColumn,
        content: params.content,
      });

      // Reload the active week's rows to verify write-back on Google Sheet
      const reqId = ++requestSeqRef.current;
      const refreshed = await fetchSheetData(selectedWeek);
      if (reqId === requestSeqRef.current) {
        rawRowsSignatureRef.current = JSON.stringify(refreshed.rows);
        setRawRows(refreshed.rows);
        if (typeof refreshed.isOpen === 'boolean') {
          setSelectedWeekOpen(refreshed.isOpen);
        }
        setLastUpdatedAt(formatTimeNow());
      }
      setSecondsLeft(autoRefreshIntervalSec);

      const gasMessage =
        typeof saveResult.message === 'string' ? saveResult.message.trim() : '';
      showToast(
        'success',
        gasMessage
          ? `${gasMessage} (${params.staffName} · ${params.dayColumn})`
          : `Đã lưu lịch của ${params.staffName} (${params.dayColumn}) và đồng bộ lại từ Google Sheet.`,
      );
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'UNAUTHORIZED') {
        setAdminToken(null);
        setAdminUsername(null);
      } else if (err instanceof GasApiError && err.code === 'WEEK_LOCKED') {
        setSelectedWeekOpen(false);
      }
      const msg =
        err instanceof Error ? err.message : 'Không thể lưu lịch vào Google Sheet.';
      showToast('error', msg);
      throw err;
    } finally {
      isMutatingRef.current = false;
      setIsSavingSchedule(false);
    }
  };

  const handleCreateWeek = async (params: {
    sheetName: string;
    weekNumber?: number;
    monthLabel?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    if (!adminToken || isMutatingRef.current) return;
    isMutatingRef.current = true;
    setIsAdminMutating(true);

    try {
      const res = await createWeekInSheet(params, adminToken);
      const createdName = (res.sheetName || params.sheetName).trim();

      // Refresh full weeks list and switch straight to the newly created week
      const weeksList = await fetchWeeksList();
      weeksSignatureRef.current = JSON.stringify(weeksList);
      weeksRef.current = weeksList;
      setWeeks(weeksList);

      const matched = weeksList.find(
        (w) => w.name.trim().toLowerCase() === createdName.toLowerCase(),
      );
      const targetName = matched ? matched.name : createdName;
      setSelectedWeek(targetName);
      setSelectedWeekOpen(matched ? matched.isOpen : false);
      setActiveTab('schedule');
      setSecondsLeft(autoRefreshIntervalSec);

      await loadWeekSheet(targetName, weeksList);

      const gasMessage = typeof res.message === 'string' ? res.message.trim() : '';
      showToast(
        'success',
        gasMessage || `Đã tạo tuần mới "${targetName}" thành công (mặc định đang khóa nhập liệu).`,
      );
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'UNAUTHORIZED') {
        setAdminToken(null);
        setAdminUsername(null);
        setIsCreateWeekOpen(false);
      }
      const msg =
        err instanceof Error ? err.message : 'Không thể tạo tuần công tác mới.';
      showToast('error', msg);
      throw err;
    } finally {
      isMutatingRef.current = false;
      setIsAdminMutating(false);
    }
  };

  const handleManageStaff = async (params: {
    mode: 'add' | 'update' | 'delete';
    sheetName: string;
    staffName?: string;
    oldName?: string;
  }) => {
    if (!adminToken || !params.sheetName || isMutatingRef.current) return;
    isMutatingRef.current = true;
    setIsAdminMutating(true);

    try {
      const res = await manageStaffInSheet(params, adminToken);

      // Reload active week's rows immediately to reflect add/update/delete
      const reqId = ++requestSeqRef.current;
      const refreshed = await fetchSheetData(params.sheetName);
      if (reqId === requestSeqRef.current) {
        rawRowsSignatureRef.current = JSON.stringify(refreshed.rows);
        setRawRows(refreshed.rows);
        setSelectedStaffId('all');
        if (typeof refreshed.isOpen === 'boolean') {
          setSelectedWeekOpen(refreshed.isOpen);
        }
        setLastUpdatedAt(formatTimeNow());
      }
      setSecondsLeft(autoRefreshIntervalSec);

      const gasMessage = typeof res.message === 'string' ? res.message.trim() : '';
      const defaultMsg =
        params.mode === 'add'
          ? `Đã thêm cán bộ "${params.staffName}" vào tuần "${params.sheetName}".`
          : params.mode === 'update'
            ? `Đã cập nhật thông tin cán bộ thành "${params.staffName}".`
            : `Đã xóa cán bộ "${params.oldName}" khỏi tuần "${params.sheetName}".`;

      showToast('success', gasMessage || defaultMsg);
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'UNAUTHORIZED') {
        setAdminToken(null);
        setAdminUsername(null);
        setIsManageStaffOpen(false);
      }
      const msg =
        err instanceof Error ? err.message : 'Không thể cập nhật danh sách cán bộ.';
      showToast('error', msg);
      throw err;
    } finally {
      isMutatingRef.current = false;
      setIsAdminMutating(false);
    }
  };

  const handleRenameWeek = async (params: {
    oldSheetName: string;
    newSheetName: string;
    startDate?: string;
    endDate?: string;
  }) => {
    if (!adminToken || isMutatingRef.current) return;
    isMutatingRef.current = true;
    setIsAdminMutating(true);

    try {
      const res = await renameWeekInSheet(params, adminToken);
      const renamedTo = (res.newSheetName || params.newSheetName).trim();

      const weeksList = await fetchWeeksList();
      weeksSignatureRef.current = JSON.stringify(weeksList);
      weeksRef.current = weeksList;
      setWeeks(weeksList);

      const matched = weeksList.find(
        (w) => w.name.trim().toLowerCase() === renamedTo.toLowerCase(),
      );
      const targetName = matched ? matched.name : renamedTo;
      setSelectedWeek(targetName);
      setSelectedWeekOpen(matched ? matched.isOpen : selectedWeekOpen);
      setSecondsLeft(autoRefreshIntervalSec);

      await loadWeekSheet(targetName, weeksList);

      const gasMessage = typeof res.message === 'string' ? res.message.trim() : '';
      showToast(
        'success',
        gasMessage || `Đã đổi tên tuần thành "${targetName}".`,
      );
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'UNAUTHORIZED') {
        setAdminToken(null);
        setAdminUsername(null);
        setIsRenameWeekOpen(false);
      }
      const msg = err instanceof Error ? err.message : 'Không thể đổi tên tuần.';
      showToast('error', msg);
      throw err;
    } finally {
      isMutatingRef.current = false;
      setIsAdminMutating(false);
    }
  };

  const handleDeleteWeek = async (sheetName: string) => {
    if (!adminToken || !sheetName || isMutatingRef.current) return;
    isMutatingRef.current = true;
    setIsAdminMutating(true);

    try {
      const prevIdx = weeksRef.current.findIndex((w) => w.name === sheetName);
      const res = await deleteWeekInSheet(sheetName, adminToken);

      const weeksList = await fetchWeeksList();
      weeksSignatureRef.current = JSON.stringify(weeksList);
      weeksRef.current = weeksList;
      setWeeks(weeksList);

      if (weeksList.length > 0) {
        const nextIdx =
          prevIdx >= 0 ? Math.min(prevIdx, weeksList.length - 1) : 0;
        const nextWeek = weeksList[nextIdx];
        setSelectedWeek(nextWeek.name);
        setSelectedWeekOpen(nextWeek.isOpen);
        setSecondsLeft(autoRefreshIntervalSec);
        await loadWeekSheet(nextWeek.name, weeksList);
      } else {
        setSelectedWeek('');
        setSelectedWeekOpen(false);
        rawRowsSignatureRef.current = '';
        setRawRows([]);
      }

      const gasMessage = typeof res.message === 'string' ? res.message.trim() : '';
      showToast(
        'success',
        gasMessage || `Đã xóa vĩnh viễn tuần "${sheetName}" khỏi Google Sheet.`,
      );
    } catch (err) {
      if (err instanceof GasApiError && err.code === 'UNAUTHORIZED') {
        setAdminToken(null);
        setAdminUsername(null);
        setIsDeleteWeekOpen(false);
      }
      const msg =
        err instanceof Error ? err.message : 'Không thể xóa tuần trên Google Sheet.';
      showToast('error', msg);
      throw err;
    } finally {
      isMutatingRef.current = false;
      setIsAdminMutating(false);
    }
  };

  const parsedData = useMemo(() => {
    return parseSheetRows(selectedWeek || 'Tuần hiện tại', rawRows);
  }, [selectedWeek, rawRows]);

  const handleInspectStaff = (staffId: string) => {
    setSelectedStaffId(staffId);
    setActiveTab('schedule');
  };

  const isLoading = isLoadingWeeks || isLoadingData;
  const isAdmin = Boolean(adminToken);
  const canEdit = selectedWeekOpen || isAdmin;

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-ambient-canvas print:bg-white min-h-screen flex flex-col text-[#0F172A]">
        <TopBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          weeks={weeks}
          selectedWeek={selectedWeek}
          isWeekOpen={selectedWeekOpen}
          onWeekChange={handleWeekChange}
          onRefresh={handleRefresh}
          isLoadingWeeks={isLoadingWeeks}
          isLoadingData={isLoadingData}
          isSyncingBackground={isSyncingBackground}
          isMutating={isMutating}
          hasError={error !== null}
          autoRefreshEnabled={autoRefreshEnabled}
          onToggleAutoRefresh={handleToggleAutoRefresh}
          autoRefreshIntervalSec={autoRefreshIntervalSec}
          onChangeInterval={setAutoRefreshIntervalSec}
          secondsLeft={secondsLeft}
          lastUpdatedAt={lastUpdatedAt}
          isAdmin={isAdmin}
          adminUsername={adminUsername}
          isTogglingWeek={isTogglingWeek}
          onOpenAdminLogin={() => setIsAdminLoginOpen(true)}
          onAdminLogout={handleAdminLogout}
          onToggleWeekOpen={handleToggleWeekOpen}
          onOpenCreateWeek={() => setIsCreateWeekOpen(true)}
          onOpenManageStaff={() => setIsManageStaffOpen(true)}
          onOpenRenameWeek={() => setIsRenameWeekOpen(true)}
          onOpenDeleteWeek={() => setIsDeleteWeekOpen(true)}
        />

        {/* Floating Feedback Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="no-print fixed top-4 right-4 z-50 max-w-md"
              role="status"
              aria-live="polite"
            >
              <div
                className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-lg text-xs font-medium ${
                  toast.type === 'success'
                    ? 'bg-white border-emerald-200 text-emerald-800'
                    : 'bg-white border-rose-200 text-rose-700'
                }`}
              >
                {toast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
                )}
                <p className="leading-relaxed flex-1">{toast.text}</p>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  aria-label="Đóng thông báo"
                  className="rounded-full p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 w-full max-w-[1640px] mx-auto px-3 sm:px-5 lg:px-6 py-5 space-y-5">
          {isLoading ? (
            <LoadingSkeleton />
          ) : error ? (
            <ErrorBanner error={error} onRetry={handleRefresh} />
          ) : weeks.length === 0 ? (
            <div className="gov-card p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">
                Chưa tìm thấy sheet tuần nào trong dữ liệu nguồn
              </p>
              <p className="text-sm text-slate-500">
                Vui lòng kiểm tra lại Google Sheet hoặc nhấn Làm mới dữ liệu.
              </p>
            </div>
          ) : (
            <>
              {/* 4 KPI Summary Cards (hidden in print) */}
              <KpiSummaryCards data={parsedData} selectedWeek={selectedWeek} />

              {activeTab === 'schedule' && (
                <WeeklyScheduleTab
                  data={parsedData}
                  selectedStaffId={selectedStaffId}
                  onSelectStaffId={setSelectedStaffId}
                  canEdit={canEdit}
                  isWeekOpen={selectedWeekOpen}
                  onSaveCell={handleSaveSchedule}
                />
              )}
              {activeTab === 'analytics' && (
                <AnalyticsTab data={parsedData} onInspectStaff={handleInspectStaff} />
              )}
              {activeTab === 'document' && <DocumentPreviewTab data={parsedData} />}
            </>
          )}
        </main>

        <footer className="no-print border-t border-[#C3D5E3] bg-white/85 backdrop-blur-sm mt-auto shadow-[0_-4px_16px_-6px_rgba(15,76,92,0.06)]">
          <div className="max-w-[1640px] mx-auto px-3 sm:px-5 lg:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-600">
              UBND xã Cù Lao Giêng · Phòng Văn hóa - Xã hội
            </span>
            <span>Dữ liệu đồng bộ 2 chiều với Google Sheets</span>
          </div>
        </footer>

        <AdminLoginModal
          isOpen={isAdminLoginOpen}
          onClose={() => setIsAdminLoginOpen(false)}
          onAuthenticated={handleAdminAuthenticated}
        />

        <CreateWeekModal
          isOpen={isAdmin && isCreateWeekOpen}
          existingWeeks={weeks}
          onClose={() => setIsCreateWeekOpen(false)}
          onCreateWeek={handleCreateWeek}
        />

        <ManageStaffModal
          isOpen={isAdmin && isManageStaffOpen}
          sheetName={selectedWeek}
          staffList={parsedData.staffList}
          onClose={() => setIsManageStaffOpen(false)}
          onManageStaff={handleManageStaff}
        />

        <RenameWeekModal
          isOpen={isAdmin && isRenameWeekOpen}
          currentSheetName={selectedWeek}
          existingWeeks={weeks}
          onClose={() => setIsRenameWeekOpen(false)}
          onRenameWeek={handleRenameWeek}
        />

        <DeleteWeekModal
          isOpen={isAdmin && isDeleteWeekOpen}
          sheetName={selectedWeek}
          onClose={() => setIsDeleteWeekOpen(false)}
          onDeleteWeek={handleDeleteWeek}
        />
      </div>
    </MotionConfig>
  );
}
