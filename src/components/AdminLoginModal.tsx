import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  fetchAdminStatus,
  loginAdminAccount,
  setupAdminAccount,
} from '../services/gasApi';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, username: string) => void;
}

export function AdminLoginModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AdminLoginModalProps) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [username, setUsername] = useState('admin');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setErrorMsg('');
    setPasscode('');
    setConfirmPasscode('');
    setCheckingStatus(true);

    void fetchAdminStatus(null)
      .then((status) => {
        if (!active) return;
        setNeedsSetup(status.needsSetup);
      })
      .catch((err) => {
        if (!active) return;
        setNeedsSetup(false);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Không thể kết nối đến máy chủ xác thực.',
        );
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMsg('Vui lòng nhập tên đăng nhập.');
      return;
    }
    if (!passcode) {
      setErrorMsg('Vui lòng nhập mã quản trị.');
      return;
    }

    if (needsSetup) {
      if (passcode.trim().length < 6) {
        setErrorMsg('Mã quản trị phải có tối thiểu 6 ký tự.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setErrorMsg('Mã quản trị xác nhận không khớp.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const auth = needsSetup
        ? await setupAdminAccount(trimmedUser, passcode)
        : await loginAdminAccount(trimmedUser, passcode);

      onAuthenticated(auth.token, auth.username);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xác thực tài khoản quản trị.',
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
        aria-labelledby="admin-login-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="modal-glow relative z-10 w-full max-w-md rounded-2xl bg-white shadow-xl border border-[#C3D5E3] overflow-hidden"
        >
          <div className="bg-[#F8FAFC] border-b border-[#E2E8F0] px-6 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F4C5C] text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="admin-login-title" className="text-base font-bold text-[#0F172A]">
                  {needsSetup ? 'Thiết lập Quản trị viên' : 'Đăng nhập Quản trị viên'}
                </h2>
                <p className="text-xs text-slate-500">
                  Phòng Văn hóa - Xã hội xã Cù Lao Giêng
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại đăng nhập"
              className="btn-glow-neutral rounded-full border border-transparent p-1.5 text-slate-500 hover:bg-white hover:text-[#0F4C5C]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {checkingStatus ? (
              <div className="py-6 text-center text-sm text-slate-500">
                Đang kiểm tra trạng thái xác thực máy chủ...
              </div>
            ) : (
              <>
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs text-[#334155] leading-relaxed">
                  {needsSetup
                    ? 'Hệ thống chưa thiết lập biến môi trường ADMIN_PASSCODE. Vui lòng tạo tài khoản quản trị lần đầu để quản lý bật/tắt nhập liệu theo tuần.'
                    : 'Xác thực an toàn qua máy chủ để bật/tắt quyền nhập liệu cho từng tuần và chỉnh sửa lịch trực tiếp.'}
                </div>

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
                    htmlFor="admin-username"
                    className="block text-xs font-semibold text-[#334155]"
                  >
                    Tên đăng nhập
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nhập tên đăng nhập quản trị..."
                    className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-passcode"
                    className="block text-xs font-semibold text-[#334155]"
                  >
                    Mã quản trị
                  </label>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder={
                        needsSetup ? 'Tối thiểu 6 ký tự...' : 'Nhập mã quản trị...'
                      }
                      className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pl-10 pr-10 text-sm text-[#0F172A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((p) => !p)}
                      aria-label={showPasscode ? 'Ẩn mã quản trị' : 'Hiện mã quản trị'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-teal-50 hover:text-[#0F4C5C] hover:ring-2 hover:ring-teal-500/20 transition-all duration-200"
                    >
                      {showPasscode ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {needsSetup && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="admin-confirm-passcode"
                      className="block text-xs font-semibold text-[#334155]"
                    >
                      Xác nhận mã quản trị
                    </label>
                    <input
                      id="admin-confirm-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Nhập lại mã quản trị..."
                      className="field-glow h-10 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A]"
                    />
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-glow-neutral inline-flex h-9.5 items-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-glow-primary inline-flex h-9.5 items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'Đang xử lý...'
                        : needsSetup
                          ? 'Lưu & Đăng nhập'
                          : 'Đăng nhập'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
