import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { signInAdminWithGoogle, signOutAdmin } from '../lib/firebase';

interface AdminLoginScreenProps {
  currentUser: User | null;
  accessDeniedReason: string | null;
  onBackToSite: () => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({
  currentUser,
  accessDeniedReason,
  onBackToSite,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      setError(
        msg.toLowerCase().includes('popup')
          ? 'Jendela login Google ditutup atau diblokir browser. Izinkan popup untuk melanjutkan.'
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    setLoading(true);
    try {
      await signOutAdmin();
      await signInAdminWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengganti akun.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      <div className="h-1 w-full esdm-ribbon" aria-hidden="true" />
      <div className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-[400px] bg-white border border-slate-200 rounded-xl shadow-[0_8px_24px_rgba(11,20,38,0.05)] p-7 sm:p-8">
          <div className="flex justify-center mb-6">
            <img
              src="./assets/sks-esdm-logos.png"
              alt="PT. SKS Listrik Kalimantan | Kementerian ESDM"
              className="h-10 w-auto object-contain select-none"
              draggable={false}
            />
          </div>

          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#0B1426] text-[#EAB308] mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#0B1426] tracking-tight">
              Panel Admin Website
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Masuk dengan akun Google admin terdaftar untuk mengatur tautan Approval Portal, Audit, dan konten halaman utama.
            </p>
          </div>

          {(accessDeniedReason || error) && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B] leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
              <div>
                <p>{error || accessDeniedReason}</p>
                {currentUser?.email && accessDeniedReason && (
                  <p className="mt-1 font-mono text-[11px] text-red-800">{currentUser.email}</p>
                )}
              </div>
            </div>
          )}

          {currentUser && accessDeniedReason ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSwitchAccount}
                disabled={loading}
                className="w-full h-11 px-4 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Ganti Akun Google</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                className="w-full h-10 px-4 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="gsi-material-button flex items-center justify-center gap-3"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0B1426]" />
              ) : (
                <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6.01-2.19-7-5.14H1.01v3.14C3.05 21.2 7.24 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5 14.03c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.21H1.01A11.99 11.99 0 0 0 0 11.69c0 1.94.46 3.77 1.01 5.48l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.79 0 3.4.62 4.66 1.83l3.5-3.5C18.08 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.86l3.99 3.14c.99-2.95 3.75-5.25 7-5.25z"
                  />
                </svg>
              )}
              <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onBackToSite}
            className="mt-6 w-full inline-flex items-center justify-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1426] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Landing Page</span>
          </button>
        </div>
      </div>
    </div>
  );
};
