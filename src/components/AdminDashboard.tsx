import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { api, type GasBridgeStatus, type SyncStatusInfo } from '../services/api';
import type {
  ActivityLogRecord,
  AnnouncementRecord,
  CategoryRecord,
  DashboardStats,
  PublicUser,
  SettingRecord,
  UrlLibraryRecord,
} from '../types/gardenind';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';
import { AdminOverview } from './admin/AdminOverview';
import { AdminSettings } from './admin/AdminSettings';
import { AnnouncementManagement } from './admin/AnnouncementManagement';
import { CategoryManagement } from './admin/CategoryManagement';
import { MemberManagement } from './admin/MemberManagement';
import { UrlLibraryManagement } from './admin/UrlLibraryManagement';

export type AdminTab = 'overview' | 'members' | 'urls' | 'categories' | 'announcements' | 'settings';

interface AdminDashboardProps {
  user: PublicUser;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'members', label: 'Manajemen Member', icon: Users },
  { id: 'urls', label: 'URL Library', icon: Link2 },
  { id: 'categories', label: 'Kategori', icon: FolderKanban },
  { id: 'announcements', label: 'Pengumuman', icon: Megaphone },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  theme,
  onToggleTheme,
  onLogout,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [settingsLogs, setSettingsLogs] = useState<ActivityLogRecord[]>([]);
  const [members, setMembers] = useState<PublicUser[]>([]);
  const [admins, setAdmins] = useState<PublicUser[]>([]);
  const [urls, setUrls] = useState<UrlLibraryRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [settings, setSettings] = useState<SettingRecord[]>([]);
  const [gasStatus, setGasStatus] = useState<GasBridgeStatus | undefined>(undefined);
  const [syncInfo, setSyncInfo] = useState<SyncStatusInfo | undefined>(undefined);

  const syncingInFlightRef = useRef(false);

  const fetchDashboardSnapshot = useCallback(async () => {
    const [ov, mem, adm, u, cat, ann, set] = await Promise.all([
      api.getAdminOverview(),
      api.getMembers(),
      api.getAdmins(),
      api.getUrls(),
      api.getCategories(),
      api.getAnnouncements(),
      api.getSettings(),
    ]);
    setStats(ov.stats);
    setLogs(ov.recentLogs);
    setMembers(mem.members);
    setAdmins(adm.admins);
    setUrls(u.urls);
    setCategories(cat.categories);
    setAnnouncements(ann.announcements);
    setSettings(set.settings);
    setSettingsLogs(set.logs);
    setGasStatus(set.gasStatus);
    setSyncInfo(set.syncInfo);
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      await fetchDashboardSnapshot();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat data dashboard Admin.');
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardSnapshot, onToast]);

  const silentRefreshData = useCallback(async () => {
    if (syncingInFlightRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    syncingInFlightRef.current = true;
    try {
      await fetchDashboardSnapshot();
    } catch {
      // Ignore silent background polling errors
    } finally {
      syncingInFlightRef.current = false;
    }
  }, [fetchDashboardSnapshot]);

  const handleManualSync = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await api.syncGasNow();
      await fetchDashboardSnapshot();
      onToast(
        'success',
        res.mode === 'google-apps-script'
          ? `Sinkronisasi Apps Script berhasil (${res.totalUsers} akun, ${res.totalLogs} log).`
          : `Data lokal disegarkan (${res.totalUsers} akun, ${res.totalLogs} log).`,
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyinkronkan data.');
    } finally {
      setSyncing(false);
    }
  }, [fetchDashboardSnapshot, onToast]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void silentRefreshData();
    }, 12000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void silentRefreshData();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [silentRefreshData]);

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    void silentRefreshData();
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[#2E1021] dark:text-[#FDF2F8] overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-gradient-to-b from-[#831843] via-[#9D174D] to-[#BE185D] dark:from-[#1C0A14] dark:via-[#3A0E24] dark:to-[#500724] text-white h-screen sticky top-0 overflow-y-auto shadow-xl">
        <div className="p-6 border-b border-white/15 flex items-center gap-3">
          <BrandMark className="w-9 h-9 shrink-0" variant="gold" />
          <div className="min-w-0">
            <div className="font-display text-base font-semibold tracking-tight truncate">
              GARDENIND
            </div>
            <div className="text-xs text-[#FDE68A] truncate">Admin Console</div>
          </div>
        </div>

        <nav aria-label="Menu Admin" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white/20 text-white shadow-sm'
                    : 'text-pink-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FDE68A]' : ''}`} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/15 space-y-2.5">
          <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/10">
            <div className="text-xs font-semibold truncate">{user.FULL_NAME}</div>
            <div className="text-xs font-mono text-[#FDE68A] truncate">{user.MEMBER_ID}</div>
          </div>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="gradient" />
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-pink-100 hover:bg-white/12 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet Top App Bar (48px compact to keep sticky chrome under 15%) */}
      <header className="lg:hidden sticky top-0 z-30 bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#DB2777] dark:from-[#1C0A14] dark:to-[#500724] text-white px-4 h-12 flex items-center justify-between border-b border-white/15">
        <div className="flex items-center gap-2 min-w-0">
          <BrandMark className="w-7 h-7 shrink-0" variant="gold" />
          <span className="font-display text-sm font-semibold truncate">GARDENIND ADMIN</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="gradient" compact />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-white hover:bg-white/10 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] bg-gradient-to-b from-[#831843] to-[#BE185D] dark:from-[#1C0A14] dark:to-[#500724] text-white h-full p-4 flex flex-col justify-between shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="px-3 py-3 mb-2 border-b border-white/15">
                <div className="text-sm font-semibold">{user.FULL_NAME}</div>
                <div className="text-xs font-mono text-[#FDE68A]">{user.MEMBER_ID}</div>
              </div>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-white/20 text-white' : 'text-pink-100/85'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-white bg-white/12 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Utility Bar */}
        <div className="hidden lg:block bg-white/85 dark:bg-[#1A0C15]/85 backdrop-blur-md border-b border-[#BE185D]/12 dark:border-pink-400/15 px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75">
              Console Pengelola <span aria-hidden="true">·</span>{' '}
              <strong className="text-[#831843] dark:text-white">{user.FULL_NAME}</strong>{' '}
              <span className="font-mono text-[#BE185D] dark:text-[#F9A8D4]">({user.MEMBER_ID})</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                {syncing ? 'Sinkronisasi...' : 'Sinkronkan'}
              </button>
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Logout
              </button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 pb-20 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverview
              stats={stats}
              logs={logs}
              loading={loading}
              syncing={syncing}
              gasConnected={Boolean(gasStatus?.configured)}
              onSync={handleManualSync}
              onNavigateTab={(tab) => selectTab(tab)}
            />
          )}
          {activeTab === 'members' && (
            <MemberManagement
              members={members}
              loading={loading}
              onRefresh={silentRefreshData}
              onToast={onToast}
            />
          )}
          {activeTab === 'urls' && (
            <UrlLibraryManagement
              urls={urls}
              categories={categories}
              loading={loading}
              onRefresh={silentRefreshData}
              onToast={onToast}
            />
          )}
          {activeTab === 'categories' && (
            <CategoryManagement
              categories={categories}
              loading={loading}
              onRefresh={silentRefreshData}
              onToast={onToast}
            />
          )}
          {activeTab === 'announcements' && (
            <AnnouncementManagement
              announcements={announcements}
              loading={loading}
              onRefresh={silentRefreshData}
              onToast={onToast}
            />
          )}
          {activeTab === 'settings' && (
            <AdminSettings
              admins={admins}
              currentAdmin={user}
              settings={settings}
              logs={settingsLogs.length > 0 ? settingsLogs : logs}
              gasStatus={gasStatus}
              syncInfo={syncInfo}
              loading={loading}
              onRefresh={silentRefreshData}
              onToast={onToast}
            />
          )}
        </main>
      </div>

      {/* Mobile & Tablet Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Navigasi cepat admin"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#1A0C15]/95 backdrop-blur-md border-t border-[#BE185D]/15 dark:border-pink-400/20 pb-safe shadow-[0_-4px_16px_rgba(131,24,67,0.08)]"
      >
        <div className="grid grid-cols-5 h-14 max-w-2xl mx-auto">
          {(
            [
              { id: 'overview', label: 'Overview', icon: LayoutDashboard },
              { id: 'members', label: 'Member', icon: Users },
              { id: 'urls', label: 'URL', icon: Link2 },
              { id: 'settings', label: 'Pengaturan', icon: Settings },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-[#BE185D] dark:text-[#F472B6] font-semibold'
                    : 'text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#831843] dark:hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeTab === 'categories' || activeTab === 'announcements'
                ? 'text-[#BE185D] dark:text-[#F472B6] font-semibold'
                : 'text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#831843] dark:hover:text-white'
            }`}
          >
            <Menu className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-full px-1">Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
