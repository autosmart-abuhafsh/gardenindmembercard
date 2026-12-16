import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  LockOpen,
  ShieldCheck,
  UserCheck,
  Wifi,
} from 'lucide-react';
import { api, type GasBridgeStatus } from '../services/api';
import type { AuthSession } from '../types/gardenind';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

interface LoginViewProps {
  mode: 'member' | 'admin';
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBack: () => void;
  onSwitchMode: (mode: 'member' | 'admin') => void;
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  mode,
  theme,
  onToggleTheme,
  onBack,
  onSwitchMode,
  onLoginSuccess,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin MFA Security Gate state (kept in memory only)
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaPasscode, setMfaPasscode] = useState('');
  const [mfaPin, setMfaPin] = useState('');
  const [showMfaPasscode, setShowMfaPasscode] = useState(false);
  const [showMfaPin, setShowMfaPin] = useState(false);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  // Post-MFA direct Google Apps Script (/exec) sync inputs
  const [mfaGasStatus, setMfaGasStatus] = useState<GasBridgeStatus | null>(null);
  const [gasUrlInput, setGasUrlInput] = useState('');
  const [connectingGas, setConnectingGas] = useState(false);
  const [gasConnectError, setGasConnectError] = useState<string | null>(null);
  const [gasConnectSuccess, setGasConnectSuccess] = useState<string | null>(null);
  const [showGasEditor, setShowGasEditor] = useState(false);

  useEffect(() => {
    setError(null);
    setPassword('');
    setShowPassword(false);
    setMfaToken(null);
    setMfaPasscode('');
    setMfaPin('');
    setShowMfaPasscode(false);
    setShowMfaPin(false);
    setMfaError(null);
    setMfaGasStatus(null);
    setGasUrlInput('');
    setConnectingGas(false);
    setGasConnectError(null);
    setGasConnectSuccess(null);
    setShowGasEditor(false);
    setIdentifier('');
  }, [mode]);

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaError(null);
    setMfaLoading(true);
    try {
      const res = await api.verifyAdminMfa({
        portalPasscode: mfaPasscode.trim(),
        portalPin: mfaPin.trim(),
      });
      setMfaToken(res.mfaToken);
      setMfaGasStatus(res.gasStatus ?? null);
      setGasUrlInput(res.gasStatus?.runtimeUrl || '');
      setGasConnectError(null);
      setGasConnectSuccess(null);
      setShowGasEditor(!res.gasStatus?.configured);
      setMfaPasscode('');
      setMfaPin('');
      setShowMfaPasscode(false);
      setShowMfaPin(false);
    } catch (err) {
      setMfaError(
        err instanceof Error ? err.message : 'Verifikasi MFA Security gagal. Periksa Password MFA dan Kode PIN.',
      );
    } finally {
      setMfaLoading(false);
    }
  };

  const handleRelockMfa = () => {
    setMfaToken(null);
    setPassword('');
    setError(null);
    setMfaError(null);
    setMfaGasStatus(null);
    setGasUrlInput('');
    setConnectingGas(false);
    setGasConnectError(null);
    setGasConnectSuccess(null);
    setShowGasEditor(false);
  };

  const handleConnectGasAfterMfa = async () => {
    if (!mfaToken) return;
    const trimmed = gasUrlInput.trim();
    if (!trimmed) {
      setGasConnectError('Tempel URL Web App Apps Script yang berakhiran /exec terlebih dahulu.');
      setGasConnectSuccess(null);
      return;
    }
    setConnectingGas(true);
    setGasConnectError(null);
    setGasConnectSuccess(null);
    try {
      const res = await api.connectGasAfterMfa({
        mfaToken,
        gasWebAppUrl: trimmed,
      });
      setMfaGasStatus(res.gasStatus);
      if (res.gasStatus.runtimeUrl) {
        setGasUrlInput(res.gasStatus.runtimeUrl);
      }
      setGasConnectSuccess(
        `Langsung tersambung & sinkron (${res.totalUsers} akun, ${res.totalLogs} log).`,
      );
      setShowGasEditor(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke URL Apps Script (/exec).';
      if (msg.toLowerCase().includes('mfa security')) {
        setMfaToken(null);
        setMfaError(msg);
      } else {
        setGasConnectError(msg);
      }
    } finally {
      setConnectingGas(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'admin' && !mfaToken) {
      setError('Selesaikan verifikasi MFA Security terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'admin') {
        const session = await api.loginAdmin({
          adminId: identifier.trim(),
          password,
          mfaToken: mfaToken!,
          ...(gasUrlInput.trim() ? { gasWebAppUrl: gasUrlInput.trim() } : {}),
        });
        onLoginSuccess(session);
      } else {
        const session = await api.loginMember({ memberId: identifier.trim(), password });
        onLoginSuccess(session);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login gagal. Silakan periksa kembali data Anda.';
      if (mode === 'admin' && msg.toLowerCase().includes('mfa security')) {
        setMfaToken(null);
        setMfaError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const isMfaGateActive = mode === 'admin' && !mfaToken;

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-8 sm:px-6 text-[#2E1021] dark:text-[#FDF2F8]">
      <div className="max-w-md w-full mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] hover:text-[#BE185D] dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Beranda
          </button>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        <motion.div
          key={isMfaGateActive ? 'mfa-gate' : `login-${mode}`}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="bg-white/92 dark:bg-[#1F0F19]/92 backdrop-blur-md rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 p-6 sm:p-8 shadow-xl shadow-pink-900/10"
        >
          <div className="flex items-center gap-3.5 mb-6">
            {isMfaGateActive ? (
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#831843] via-[#BE185D] to-[#EC4899] flex items-center justify-center shadow-md shadow-pink-600/25 shrink-0">
                <Lock className="w-5 h-5 text-[#FDE68A]" aria-hidden="true" />
              </div>
            ) : (
              <BrandMark className="w-10 h-10 shrink-0" variant={theme === 'dark' ? 'gold' : 'rose'} />
            )}
            <div>
              <p className="text-xs font-semibold text-[#DB2777] dark:text-[#F472B6]">
                {isMfaGateActive ? 'MFA Security Portal Admin' : 'Gardenind Member Hub'}
              </p>
              <h1 className="font-display text-2xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
                {mode === 'admin'
                  ? isMfaGateActive
                    ? 'Kunci Keamanan Admin'
                    : 'Login Admin'
                  : 'Login Member'}
              </h1>
            </div>
          </div>

          {isMfaGateActive ? (
            <form onSubmit={handleMfaSubmit} className="space-y-4" noValidate>
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF7FA] dark:bg-[#291522] border border-[#BE185D]/20 dark:border-pink-400/25 text-xs text-[#2E1021] dark:text-[#FBCFE8] leading-relaxed">
                <Lock className="w-4 h-4 text-[#BE185D] dark:text-[#F5B841] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Akses Login Admin dilindungi oleh <strong>MFA Security</strong>. Masukkan Password MFA dan Kode PIN
                  untuk membuka gembok portal pengelola.
                </span>
              </div>

              {mfaError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/35 text-red-900 dark:text-red-100 text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{mfaError}</span>
                </div>
              )}

              <div>
                <label htmlFor="mfa-passcode" className="block text-sm font-medium mb-1.5">
                  Password MFA Security
                </label>
                <div className="relative">
                  <input
                    id="mfa-passcode"
                    type={showMfaPasscode ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    value={mfaPasscode}
                    onChange={(e) => setMfaPasscode(e.target.value)}
                    placeholder="Masukkan password MFA"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMfaPasscode((prev) => !prev)}
                    aria-label={showMfaPasscode ? 'Sembunyikan password MFA' : 'Tampilkan password MFA'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#BE185D] dark:hover:text-white cursor-pointer"
                  >
                    {showMfaPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="mfa-pin" className="block text-sm font-medium mb-1.5">
                  Kode PIN Keamanan
                </label>
                <div className="relative">
                  <input
                    id="mfa-pin"
                    type={showMfaPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={12}
                    required
                    autoComplete="one-time-code"
                    value={mfaPin}
                    onChange={(e) => setMfaPin(e.target.value)}
                    placeholder="Masukkan kode PIN"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMfaPin((prev) => !prev)}
                    aria-label={showMfaPin ? 'Sembunyikan kode PIN' : 'Tampilkan kode PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#BE185D] dark:hover:text-white cursor-pointer"
                  >
                    {showMfaPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={mfaLoading}
                className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] disabled:opacity-60 text-white text-sm font-semibold shadow-md shadow-pink-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                <span>{mfaLoading ? 'Memverifikasi MFA...' : 'Buka Gembok & Lanjutkan'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'admin' && (
                <div className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-200">
                    <LockOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    MFA Security Terverifikasi
                  </span>
                  <button
                    type="button"
                    onClick={handleRelockMfa}
                    className="font-semibold text-[#831843] dark:text-[#F9A8D4] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Kunci Ulang
                  </button>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/35 text-red-900 dark:text-red-100 text-sm space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                  {mode === 'admin' && gasUrlInput.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setGasUrlInput('');
                        setGasConnectError(null);
                        setError(null);
                      }}
                      className="text-xs font-semibold underline text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                    >
                      Kosongkan URL /exec &amp; masuk ke Dashboard dulu
                    </button>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="login-identifier" className="block text-sm font-medium mb-1.5">
                  {mode === 'admin' ? 'ID Admin' : 'ID Member'}
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={mode === 'admin' ? 'Contoh: admin' : 'Contoh: GDI-2026-0001'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#BE185D] dark:hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'admin' && (
                <div className="rounded-xl border border-[#BE185D]/20 dark:border-pink-400/20 bg-[#FFF7FA] dark:bg-[#140910]/80 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[#831843] dark:text-[#FDF2F8] truncate">
                        Sinkronisasi Apps Script (URL /exec)
                      </span>
                    </div>
                    {mfaGasStatus?.configured && (
                      <button
                        type="button"
                        onClick={() => setShowGasEditor((prev) => !prev)}
                        className="text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {showGasEditor ? 'Tutup' : 'Ubah URL'}
                      </button>
                    )}
                  </div>

                  {mfaGasStatus?.configured && !showGasEditor ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate font-mono">{mfaGasStatus.maskedUrl}</span>
                      </div>
                      {gasConnectSuccess && (
                        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          {gasConnectSuccess}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div>
                        <label htmlFor="login-gas-url" className="block text-xs font-medium mb-1">
                          URL Web App Apps Script (/exec)
                        </label>
                        <input
                          id="login-gas-url"
                          type="text"
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={gasUrlInput}
                          onChange={(e) => {
                            setGasUrlInput(e.target.value);
                            setGasConnectError(null);
                          }}
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className="w-full px-3 py-2 rounded-lg border border-[#BE185D]/25 dark:border-pink-400/25 bg-white dark:bg-[#1F0F19] text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleConnectGasAfterMfa}
                        disabled={connectingGas || loading}
                        className="w-full py-2 px-3 rounded-lg bg-[#FDF2F8] dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] border border-[#BE185D]/30 dark:border-pink-400/30 text-xs font-semibold text-[#831843] dark:text-[#FBCFE8] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Wifi className={`w-3.5 h-3.5 ${connectingGas ? 'animate-pulse' : ''}`} aria-hidden="true" />
                        <span>{connectingGas ? 'Menyambungkan ke Server...' : 'Hubungkan & Sinkronkan Server'}</span>
                      </button>

                      {gasConnectError && (
                        <div
                          role="alert"
                          className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/35 text-red-900 dark:text-red-100 text-[11px] space-y-1.5"
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{gasConnectError}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setGasUrlInput('');
                              setGasConnectError(null);
                            }}
                            className="font-semibold underline text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                          >
                            Kosongkan URL untuk masuk &amp; salin code.gs
                          </button>
                        </div>
                      )}

                      {gasConnectSuccess && (
                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{gasConnectSuccess}</span>
                        </div>
                      )}

                      <p className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/70 leading-relaxed">
                        Tempel URL <span className="font-mono">/exec</span> lalu klik <strong>Hubungkan &amp; Sinkronkan Server</strong> (atau langsung masuk) agar database Google Sheets tersambung di semua perangkat.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] disabled:opacity-60 text-white text-sm font-semibold shadow-md shadow-pink-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {mode === 'admin' ? (
                  <ShieldCheck className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                ) : (
                  <UserCheck className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                )}
                <span>
                  {loading
                    ? 'Memverifikasi & Menyinkronkan...'
                    : mode === 'admin'
                      ? gasUrlInput.trim()
                        ? 'Sinkronkan & Masuk Admin'
                        : 'Masuk sebagai Admin'
                      : 'Masuk sebagai Member'}
                </span>
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#BE185D]/12 dark:border-pink-400/15 space-y-3">
            {mode === 'member' ? (
              <div className="flex items-start gap-2 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75">
                <Lock className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F5B841] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Tidak tersedia pendaftaran mandiri. Keanggotaan hanya tersedia bagi pelanggan yang telah didaftarkan oleh
                  Admin Gardenind.
                </span>
              </div>
            ) : null}

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6D3B54] dark:text-[#FBCFE8]/70">
                {mode === 'member' ? 'Pengelola Gardenind?' : 'Pelanggan terdaftar?'}
              </span>
              <button
                type="button"
                onClick={() => onSwitchMode(mode === 'member' ? 'admin' : 'member')}
                className="font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer"
              >
                {mode === 'member' ? 'Buka Login Admin' : 'Buka Login Member'}
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      <p className="text-center text-xs text-[#6D3B54]/80 dark:text-[#FBCFE8]/60 mt-8">
        Gardenind — Garden Flower Indah · Portal Keanggotaan Digital
      </p>
    </div>
  );
};

