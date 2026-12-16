import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  Link2,
  RefreshCw,
  Save,
  Server,
  Wifi,
} from 'lucide-react';
import { api, type GasBridgeStatus, type SyncStatusInfo } from '../../services/api';
import type { ActivityLogRecord, PublicUser, SettingRecord } from '../../types/gardenind';
import { AdminAccountManagement } from './AdminAccountManagement';

export type { GasBridgeStatus };

interface AdminSettingsProps {
  admins: PublicUser[];
  currentAdmin: PublicUser;
  settings: SettingRecord[];
  logs: ActivityLogRecord[];
  gasStatus?: GasBridgeStatus;
  syncInfo?: SyncStatusInfo;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export const AdminSettings: React.FC<AdminSettingsProps> = ({
  admins,
  currentAdmin,
  settings,
  logs,
  gasStatus,
  syncInfo,
  loading,
  onRefresh,
  onToast,
}) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const [gasUrlInput, setGasUrlInput] = useState('');
  const [gasSecretInput, setGasSecretInput] = useState('');
  const [showGasSecret, setShowGasSecret] = useState(false);
  const [testingGas, setTestingGas] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [gasTestError, setGasTestError] = useState<string | null>(null);
  const [gasTestResult, setGasTestResult] = useState<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    timestamp: string;
  } | null>(null);

  const [gasFiles, setGasFiles] = useState<Record<string, string> | null>(null);
  const [activeGasTab, setActiveGasTab] = useState<'code.gs' | 'setup.gs'>('code.gs');
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const gasUrlInitializedRef = useRef(false);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const s of settings) {
      next[s.SETTING_KEY] = s.SETTING_VALUE;
    }
    setValues(next);
  }, [settings]);

  useEffect(() => {
    if (gasStatus?.runtimeUrl && !gasUrlInitializedRef.current) {
      gasUrlInitializedRef.current = true;
      setGasUrlInput(gasStatus.runtimeUrl);
    }
  }, [gasStatus?.runtimeUrl]);

  useEffect(() => {
    api
      .getGasBundle()
      .then((res) => setGasFiles(res.files))
      .catch(() => setGasFiles(null));
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = Object.entries(values).map(([SETTING_KEY, SETTING_VALUE]) => ({
        SETTING_KEY,
        SETTING_VALUE,
      }));
      await api.updateSettings(payload);
      onToast('success', 'Pengaturan portal berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunSafeMigration = async () => {
    setMigrating(true);
    try {
      const res = await api.runSafeMigration();
      onToast(
        'success',
        `Safe Migration selesai: ${res.preservedUsers} akun terjaga, +${res.addedCategories} kategori, +${res.addedSettings} pengaturan.`,
      );
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menjalankan Safe Migration.');
    } finally {
      setMigrating(false);
    }
  };

  const handleTestGasConnection = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setTestingGas(true);
    setGasTestResult(null);
    setGasTestError(null);
    try {
      const trimmedUrl = gasUrlInput.trim();
      const trimmedSecret = gasSecretInput.trim();
      const res = await api.testGasConnection(
        trimmedUrl || trimmedSecret
          ? {
              gasWebAppUrl: trimmedUrl || undefined,
              gasApiSecret: trimmedSecret || undefined,
            }
          : undefined,
      );
      setGasTestResult({
        spreadsheetId: res.spreadsheetId,
        spreadsheetUrl: res.spreadsheetUrl,
        timestamp: res.timestamp,
      });
      setGasSecretInput('');
      onToast('success', 'Koneksi & sinkronisasi dengan Google Apps Script berhasil.');
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Google Apps Script.';
      setGasTestError(msg);
      onToast('error', msg);
    } finally {
      setTestingGas(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncingNow(true);
    setGasTestError(null);
    try {
      const res = await api.syncGasNow();
      if (res.spreadsheetId) {
        setGasTestResult({
          spreadsheetId: res.spreadsheetId,
          spreadsheetUrl: res.spreadsheetUrl || '',
          timestamp: res.syncedAt,
        });
      }
      onToast(
        'success',
        res.mode === 'google-apps-script'
          ? `Sinkronisasi database selesai (${res.totalUsers} akun, ${res.totalLogs} log aktivitas).`
          : `Database lokal diperbarui (${res.totalUsers} akun, ${res.totalLogs} log aktivitas).`,
      );
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan database.';
      setGasTestError(msg);
      onToast('error', msg);
    } finally {
      setSyncingNow(false);
    }
  };

  const handleCopyGas = async (fileName: string) => {
    if (!gasFiles?.[fileName]) return;
    await navigator.clipboard.writeText(gasFiles[fileName]);
    setCopiedFile(fileName);
    onToast('success', `Isi file ${fileName} disalin ke clipboard.`);
    setTimeout(() => setCopiedFile(null), 2000);
  };

  const handleDownloadGas = (fileName: string) => {
    if (!gasFiles?.[fileName]) return;
    const blob = new Blob([gasFiles[fileName]], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
        Memuat pengaturan...
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-8"
    >
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
          Pengaturan, Akun Pengelola & Server Apps Script
        </h1>
        <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
          Kelola akun pengelola Admin (ID & Password), profil usaha, URL Web App Apps Script (/exec), dan Safe Migration.
        </p>
      </div>

      {/* Admin Accounts Management (Pengelola) */}
      <AdminAccountManagement
        admins={admins}
        currentAdmin={currentAdmin}
        onRefresh={onRefresh}
        onToast={onToast}
      />

      {/* Google Apps Script Server Bridge & URL /exec Configuration */}
      <section className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 p-6 space-y-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#831843] dark:text-white">
              <Server className="w-5 h-5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                Jembatan Database Google Apps Script & Deploy Vercel
              </h2>
            </div>
            <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75">
              Sinkronisasi langsung (real-time) data Member, Log Aktivitas, URL Library, Kategori, Pengumuman, dan Pengaturan di HP, Tablet, Laptop, dan PC.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={syncingNow || testingGas}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#FDF2F8] dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] border border-[#BE185D]/25 dark:border-pink-400/25 text-[#831843] dark:text-[#FBCFE8] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${syncingNow ? 'animate-spin' : ''}`} aria-hidden="true" />
              {syncingNow ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
            </button>
            <button
              type="button"
              onClick={() => handleTestGasConnection()}
              disabled={testingGas || syncingNow}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-xs font-semibold shadow-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Wifi className={`w-4 h-4 ${testingGas ? 'animate-pulse' : ''}`} aria-hidden="true" />
              {testingGas ? 'Menguji Koneksi...' : 'Uji Koneksi Apps Script'}
            </button>
          </div>
        </div>

        {/* Live Bridge Config Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#FDF2F8] dark:bg-[#291522] border border-[#BE185D]/12 dark:border-pink-400/15">
            <div className="text-[#6D3B54] dark:text-[#FBCFE8]/70 mb-1">Status Bridge Server</div>
            <div className="font-semibold flex items-center gap-1.5 text-[#831843] dark:text-white">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  gasStatus?.configured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }`}
                aria-hidden="true"
              />
              {gasStatus?.configured ? 'Terhubung ke Apps Script' : 'Mode Lokal (URL /exec Belum Diatur)'}
            </div>
            {syncInfo?.lastSyncedAt && (
              <div className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/65 mt-1 font-mono">
                Sinkron: {new Date(syncInfo.lastSyncedAt).toLocaleString('id-ID')}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF2F8] dark:bg-[#291522] border border-[#BE185D]/12 dark:border-pink-400/15">
            <div className="text-[#6D3B54] dark:text-[#FBCFE8]/70 mb-1">GAS_WEB_APP_URL (/exec)</div>
            <div className="font-mono truncate text-[#831843] dark:text-[#F9A8D4]">
              {gasStatus?.maskedUrl || 'Belum diisi'}
            </div>
            <div className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/65 mt-1">
              Sumber: {gasStatus?.source === 'env' ? 'Environment Vercel' : gasStatus?.source === 'runtime' ? 'Input Panel Admin' : gasStatus?.source === 'mixed' ? 'Panel + Env' : 'Belum diatur'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FDF2F8] dark:bg-[#291522] border border-[#BE185D]/12 dark:border-pink-400/15">
            <div className="text-[#6D3B54] dark:text-[#FBCFE8]/70 mb-1">Keamanan Bridge & Sesi</div>
            <div className="font-semibold text-[#831843] dark:text-white">
              GAS_API_SECRET: {gasStatus?.hasSecret ? 'Aktif Terproteksi' : 'Belum Diatur'}
            </div>
            {syncInfo?.lastSyncError && (
              <div className="text-[11px] text-red-600 dark:text-red-300 mt-1 line-clamp-2">
                {syncInfo.lastSyncError}
              </div>
            )}
          </div>
        </div>

        {/* Direct URL (/exec) & Secret Configuration Form */}
        <form
          onSubmit={handleTestGasConnection}
          className="p-4 sm:p-5 rounded-xl bg-[#FFF7FA] dark:bg-[#140910] border border-[#BE185D]/15 dark:border-pink-400/20 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#831843] dark:text-white">
            <Link2 className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
            <span>Konfigurasi Langsung URL Web App Apps Script (/exec)</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
            <div className="lg:col-span-6">
              <label htmlFor="settings-gas-url" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                URL Web App Apps Script (/exec)
              </label>
              <input
                id="settings-gas-url"
                type="url"
                value={gasUrlInput}
                onChange={(e) => setGasUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#1F0F19] text-[#2E1021] dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
              />
            </div>

            <div className="lg:col-span-4">
              <label htmlFor="settings-gas-secret" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                GAS_API_SECRET {gasStatus?.hasSecret ? '(Opsional jika tetap)' : '*'}
              </label>
              <div className="relative">
                <input
                  id="settings-gas-secret"
                  type={showGasSecret ? 'text' : 'password'}
                  autoComplete="off"
                  value={gasSecretInput}
                  onChange={(e) => setGasSecretInput(e.target.value)}
                  placeholder={gasStatus?.hasSecret ? 'Sudah aktif (kosongkan jika tetap)' : 'Masukkan kunci secret Apps Script'}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#1F0F19] text-[#2E1021] dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
                />
                <button
                  type="button"
                  onClick={() => setShowGasSecret((v) => !v)}
                  aria-label={showGasSecret ? 'Sembunyikan GAS API Secret' : 'Tampilkan GAS API Secret'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
                >
                  {showGasSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={testingGas || syncingNow}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-gradient-to-r from-[#831843] to-[#BE185D] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-xs font-semibold shadow-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Wifi className={`w-3.5 h-3.5 ${testingGas ? 'animate-pulse' : ''}`} aria-hidden="true" />
                {testingGas ? 'Menguji...' : 'Simpan & Uji'}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/70 leading-relaxed">
            Saat disimpan, sistem langsung menguji koneksi ke URL <span className="font-mono">/exec</span>, menyinkronkan data Member &amp; Log Aktivitas dengan Google Sheets, serta menjaga agar data tetap seragam di semua perangkat. Untuk deploy multi-instance Vercel, tetap pasang <span className="font-mono">GAS_WEB_APP_URL</span> dan <span className="font-mono">GAS_API_SECRET</span> pada Environment Variables Vercel.
          </p>
        </form>

        {gasTestError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-500/35 text-xs text-red-900 dark:text-red-100"
          >
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{gasTestError}</span>
          </div>
        )}

        {gasTestResult && (
          <div className="p-4 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-500/30 text-xs space-y-1.5">
            <div className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Server Google Apps Script Merespons Normal ({new Date(gasTestResult.timestamp).toLocaleString('id-ID')})
            </div>
            <div className="font-mono text-emerald-800 dark:text-emerald-300 break-all">
              Spreadsheet ID: {gasTestResult.spreadsheetId}
            </div>
            {gasTestResult.spreadsheetUrl && (
              <a
                href={gasTestResult.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline"
              >
                Buka Google Sheets Database <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {/* Deployment Guide */}
        <div className="p-4 rounded-xl bg-[#FFF7FA] dark:bg-[#140910] border border-[#BE185D]/12 dark:border-pink-400/15 space-y-2.5 text-xs text-[#2E1021]/85 dark:text-[#FBCFE8]/80">
          <div className="flex items-center gap-1.5 font-semibold text-[#831843] dark:text-white">
            <Cloud className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
            Panduan Singkat Deploy Vercel & Koneksi Google Apps Script
          </div>
          <ol className="list-decimal pl-5 space-y-1.5 leading-relaxed">
            <li>
              Buka Google Sheets baru, masuk ke <strong>Extensions &rarr; Apps Script</strong>, lalu tempel isi file{' '}
              <code className="font-mono px-1 py-0.5 rounded bg-[#FCE7F3] dark:bg-[#291522]">code.gs</code> dan{' '}
              <code className="font-mono px-1 py-0.5 rounded bg-[#FCE7F3] dark:bg-[#291522]">setup.gs</code> di bawah.
            </li>
            <li>
              Jalankan fungsi <code className="font-mono">setupGardenindDatabase()</code>, kemudian buka{' '}
              <strong>Project Settings &rarr; Script Properties</strong> dan tambahkan properti{' '}
              <code className="font-mono">GAS_API_SECRET</code> dengan kata sandi acak yang kuat.
            </li>
            <li>
              Klik <strong>Deploy &rarr; New Deployment &rarr; Web app</strong> (Execute as: <em>Me</em>, Who has access:{' '}
              <em>Anyone</em>) dan salin URL <code className="font-mono">https://script.google.com/macros/s/.../exec</code>.
            </li>
            <li>
              Masukkan URL <code className="font-mono">/exec</code> &amp; <code className="font-mono">GAS_API_SECRET</code> pada form di atas (atau saat Login Admin setelah MFA), dan simpan juga ke Environment Variables Vercel (<code className="font-mono">GAS_WEB_APP_URL</code>, <code className="font-mono">GAS_API_SECRET</code>, <code className="font-mono">SESSION_SECRET</code>) lalu redeploy.
            </li>
          </ol>
        </div>
      </section>

      {/* Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-6 space-y-4 shadow-sm"
      >
        <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white">
          Konfigurasi Portal
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {settings.map((setting) => (
            <div key={setting.SETTING_KEY}>
              <label
                htmlFor={`set-${setting.SETTING_KEY}`}
                className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1"
              >
                {setting.SETTING_KEY}
              </label>
              <input
                id={`set-${setting.SETTING_KEY}`}
                type="text"
                value={values[setting.SETTING_KEY] ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [setting.SETTING_KEY]: e.target.value }))
                }
                className="w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
              />
              <p className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65 mt-1">{setting.DESCRIPTION}</p>
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Safe Migration */}
      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#831843] dark:text-white">
            <Database className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">
              Pemeriksaan Struktur & Safe Migration
            </h2>
          </div>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75">
            Memverifikasi kelengkapan 6 tabel dan 13 kategori default tanpa menghapus data member maupun kata sandi yang sudah ada.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunSafeMigration}
          disabled={migrating}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#FDF2F8] dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] border border-[#BE185D]/20 dark:border-pink-400/25 text-[#831843] dark:text-[#FBCFE8] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${migrating ? 'animate-spin' : ''}`} aria-hidden="true" />
          {migrating ? 'Memeriksa...' : 'Jalankan Safe Migration'}
        </button>
      </div>

      {/* Google Apps Script 2-File Bundle */}
      {gasFiles && (
        <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 overflow-hidden shadow-sm">
          <div className="p-5 sm:p-6 border-b border-[#BE185D]/10 dark:border-pink-400/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[#831843] dark:text-white">
                <FileCode2 className="w-4 h-4 text-[#D97706] dark:text-[#F5B841]" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold">
                  Paket Google Apps Script (2 File Utama)
                </h2>
              </div>
              <p className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 mt-1">
                Salin atau unduh file <span className="font-mono">code.gs</span> dan{' '}
                <span className="font-mono">setup.gs</span> untuk diterapkan ke proyek Google Apps Script &amp; Google Sheets Anda.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyGas(activeGasTab)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
              >
                {copiedFile === activeGasTab ? (
                  <Check className="w-3.5 h-3.5 text-[#DB2777]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Salin {activeGasTab}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadGas(activeGasTab)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white text-xs font-semibold hover:from-[#9D174D] hover:to-[#DB2777] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh
              </button>
            </div>
          </div>

          <div className="flex border-b border-[#BE185D]/10 dark:border-pink-400/15 bg-[#FDF2F8]/70 dark:bg-[#291522] px-4 gap-2 pt-2 overflow-x-auto no-scrollbar">
            {(['code.gs', 'setup.gs'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveGasTab(tab)}
                className={`px-4 py-2 text-xs font-mono font-semibold rounded-t-lg border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeGasTab === tab
                    ? 'border-[#BE185D] dark:border-[#F472B6] bg-white dark:bg-[#1F0F19] text-[#831843] dark:text-white'
                    : 'border-transparent text-[#6D3B54] dark:text-[#FBCFE8]/65 hover:text-[#831843] dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <pre className="p-4 max-h-80 max-w-full overflow-auto bg-[#1D0B16] text-[#FCE7F3] text-xs font-mono leading-relaxed">
            <code>{gasFiles[activeGasTab] || '// Memuat berkas...'}</code>
          </pre>
        </div>
      )}

      {/* Full Activity Log */}
      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-[#BE185D]/10 dark:border-pink-400/15">
          <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white">
            Log Aktivitas Sistem ({logs.length})
          </h2>
        </div>
        {/* Mobile Log List */}
        <div className="md:hidden divide-y divide-[#BE185D]/10 dark:divide-pink-400/15 max-h-80 overflow-y-auto">
          {logs.map((log) => (
            <div key={log.LOG_ID} className="p-3.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#DB2777] dark:text-[#F472B6]">{log.ACTIVITY_TYPE}</span>
                <span className="font-mono text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/70 tabular-nums shrink-0">
                  {new Date(log.TIMESTAMP).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </div>
              <div className="text-[#2E1021] dark:text-[#FDF2F8] leading-snug">{log.ACTIVITY_DETAIL}</div>
              <div className="font-mono text-[11px] text-[#831843] dark:text-[#F9A8D4]">{log.MEMBER_ID}</div>
            </div>
          ))}
        </div>

        {/* Tablet & Desktop Log Table */}
        <div className="hidden md:block overflow-x-auto max-h-72">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FDF2F8]/80 dark:bg-[#291522] text-[#6D3B54] dark:text-[#FBCFE8]/80 sticky top-0">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Waktu</th>
                <th className="py-2.5 px-4 font-semibold">ID</th>
                <th className="py-2.5 px-4 font-semibold">Aktivitas</th>
                <th className="py-2.5 px-4 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
              {logs.map((log) => (
                <tr key={log.LOG_ID}>
                  <td className="py-2 px-4 font-mono whitespace-nowrap tabular-nums">
                    {new Date(log.TIMESTAMP).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2 px-4 font-mono whitespace-nowrap text-[#831843] dark:text-[#F9A8D4]">
                    {log.MEMBER_ID}
                  </td>
                  <td className="py-2 px-4 font-semibold text-[#DB2777] dark:text-[#F472B6] whitespace-nowrap">
                    {log.ACTIVITY_TYPE}
                  </td>
                  <td className="py-2 px-4">{log.ACTIVITY_DETAIL}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
};
