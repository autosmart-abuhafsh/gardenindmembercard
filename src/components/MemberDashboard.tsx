import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  User,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import type { AnnouncementRecord, CategoryRecord, PublicUser, UrlLibraryRecord } from '../types/gardenind';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';
import { MemberCard } from './member/MemberCard';
import { MemberProfile } from './member/MemberProfile';
import { MemberUrlLibrary } from './member/MemberUrlLibrary';

export type MemberTab = 'dashboard' | 'card' | 'library' | 'announcements' | 'profile';

interface MemberDashboardProps {
  user: PublicUser;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const NAV_ITEMS: Array<{
  id: MemberTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'card', label: 'Member Card', shortLabel: 'Kartu', icon: Award },
  { id: 'library', label: 'Perpustakaan URL', shortLabel: 'Library', icon: Link2 },
  { id: 'announcements', label: 'Pengumuman', shortLabel: 'Info', icon: Megaphone },
  { id: 'profile', label: 'Profil', shortLabel: 'Profil', icon: User },
];

export const MemberDashboard: React.FC<MemberDashboardProps> = ({
  user,
  theme,
  onToggleTheme,
  onLogout,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<MemberTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [memberInfo, setMemberInfo] = useState<PublicUser>(user);
  const [summary, setSummary] = useState({
    totalActiveUrls: 0,
    totalActiveCategories: 0,
    totalAnnouncements: 0,
  });
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [urls, setUrls] = useState<UrlLibraryRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const syncingRef = useRef(false);

  const applyMemberSnapshot = useCallback((data: Awaited<ReturnType<typeof api.getMemberDashboard>>) => {
    setMemberInfo(data.member);
    setSummary(data.summary);
    setCategories(data.categories);
    setUrls(data.urls);
    setAnnouncements(data.announcements);
  }, []);

  const loadMemberData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getMemberDashboard();
      applyMemberSnapshot(data);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memuat data portal member.');
    } finally {
      setLoading(false);
    }
  }, [applyMemberSnapshot, onToast]);

  const silentRefreshMember = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    syncingRef.current = true;
    try {
      const data = await api.getMemberDashboard();
      applyMemberSnapshot(data);
    } catch {
      // Ignore silent background polling errors
    } finally {
      syncingRef.current = false;
    }
  }, [applyMemberSnapshot]);

  useEffect(() => {
    loadMemberData();
  }, [loadMemberData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void silentRefreshMember();
    }, 15000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void silentRefreshMember();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [silentRefreshMember]);

  const selectTab = (tab: MemberTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    void silentRefreshMember();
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
            <div className="text-xs text-[#FDE68A] truncate">Member Hub</div>
          </div>
        </div>

        <nav aria-label="Menu Member" className="flex-1 p-4 space-y-1">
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
          <span className="font-display text-sm font-semibold truncate">GARDENIND MEMBER</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} variant="gradient" compact />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Tutup menu member' : 'Buka menu member'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-white hover:bg-white/10 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[85vw] bg-gradient-to-b from-[#831843] to-[#BE185D] dark:from-[#1C0A14] dark:to-[#500724] text-white h-full p-4 flex flex-col justify-between shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="px-3 py-3 mb-2 border-b border-white/15">
                <div className="text-sm font-semibold">{memberInfo.FULL_NAME}</div>
                <div className="text-xs font-mono text-[#FDE68A]">{memberInfo.MEMBER_ID}</div>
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

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Member Top Welcome Strip */}
        <div className="bg-white/85 dark:bg-[#1A0C15]/85 backdrop-blur-md border-b border-[#BE185D]/12 dark:border-pink-400/15 px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75">
                Selamat Datang, <strong className="text-[#831843] dark:text-white">{memberInfo.FULL_NAME}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs mt-0.5">
                <span className="font-mono font-semibold text-[#831843] dark:text-[#F9A8D4]">{memberInfo.MEMBER_ID}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#DB2777] dark:text-[#F472B6]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {memberInfo.MEMBERSHIP_STATUS}
                </span>
              </div>
            </div>
            <div className="hidden lg:flex items-center gap-2.5">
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

        <main className="flex-1 p-4 pb-20 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8 max-w-6xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-8"
            >
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
                  Dashboard Pelanggan
                </h1>
                <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
                  Ringkasan keanggotaan, pustaka URL digital, dan pengumuman terbaru dari Gardenind.
                </p>
              </div>

              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="col-span-2 sm:col-span-1 p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/12 dark:border-pink-400/15 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 mb-2">
                    <span>Status Membership</span>
                    <CheckCircle2 className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
                  </div>
                  <div className="font-display text-2xl font-semibold text-[#831843] dark:text-white">
                    {memberInfo.MEMBERSHIP_STATUS}
                  </div>
                  <div className="text-xs text-[#DB2777] dark:text-[#F5B841] font-semibold mt-1">PELANGGAN SETIA</div>
                </div>

                <button
                  type="button"
                  onClick={() => selectTab('library')}
                  className="text-left p-5 rounded-2xl bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/12 dark:border-pink-400/15 hover:border-[#BE185D]/40 dark:hover:border-pink-400/40 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 mb-2">
                    <span>Jumlah URL Library</span>
                    <Link2 className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6]" aria-hidden="true" />
                  </div>
                  <div className="font-mono text-3xl font-semibold text-[#831843] dark:text-white tabular-nums">
                    {summary.totalActiveUrls}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#DB2777] dark:text-[#F472B6] mt-1">
                    Buka Perpustakaan <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                </button>

                <div className="p-5 rounded-2xl bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/12 dark:border-pink-400/15 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 mb-2">
                    <span>Jumlah Kategori</span>
                    <FolderKanban className="w-4 h-4 text-[#DB2777] dark:text-[#F5B841]" aria-hidden="true" />
                  </div>
                  <div className="font-mono text-3xl font-semibold text-[#831843] dark:text-white tabular-nums">
                    {summary.totalActiveCategories}
                  </div>
                  <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65 mt-1">Topik & layanan tanaman</div>
                </div>
              </div>

              {/* Latest Announcements */}
              <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#DB2777] dark:text-[#F5B841]" aria-hidden="true" />
                    <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white">
                      Pengumuman Terbaru
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab('announcements')}
                    className="text-xs font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer"
                  >
                    Lihat Semua
                  </button>
                </div>

                {loading ? (
                  <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">Memuat pengumuman...</p>
                ) : announcements.length === 0 ? (
                  <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">Belum ada pengumuman aktif saat ini.</p>
                ) : (
                  <div className="divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
                    {announcements.slice(0, 3).map((ann) => (
                      <div key={ann.ANNOUNCEMENT_ID} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="font-mono text-xs text-[#DB2777] dark:text-[#F472B6] mb-1 tabular-nums">
                          {ann.PUBLICATION_DATE}
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#831843] dark:text-white">
                          {ann.TITLE}
                        </h3>
                        <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/80 mt-1 leading-relaxed">{ann.CONTENT}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'card' && <MemberCard member={memberInfo} />}

          {activeTab === 'library' && (
            <MemberUrlLibrary
              urls={urls}
              categories={categories}
              loading={loading}
              onRefresh={loadMemberData}
            />
          )}

          {activeTab === 'announcements' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-6"
            >
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
                  Pengumuman Gardenind
                </h1>
                <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
                  Informasi resmi seputar racikan pupuk, pembibitan, dan layanan pelanggan.
                </p>
              </div>
              {announcements.length === 0 ? (
                <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
                  Belum ada pengumuman aktif.
                </div>
              ) : (
                <div className="space-y-4">
                  {announcements.map((ann) => (
                    <article
                      key={ann.ANNOUNCEMENT_ID}
                      className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-6 shadow-sm"
                    >
                      <div className="font-mono text-xs text-[#DB2777] dark:text-[#F472B6] mb-1.5 tabular-nums">
                        {ann.PUBLICATION_DATE}
                      </div>
                      <h2 className="font-display text-xl font-semibold text-[#831843] dark:text-white mb-2">
                        {ann.TITLE}
                      </h2>
                      <p className="text-sm text-[#2E1021]/85 dark:text-[#FBCFE8]/85 leading-relaxed">{ann.CONTENT}</p>
                    </article>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <MemberProfile member={memberInfo} onToast={onToast} />
          )}
        </main>
      </div>

      {/* Mobile & Tablet Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Navigasi cepat member"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#1A0C15]/95 backdrop-blur-md border-t border-[#BE185D]/15 dark:border-pink-400/20 pb-safe shadow-[0_-4px_16px_rgba(131,24,67,0.08)]"
      >
        <div className="grid grid-cols-5 h-14 max-w-2xl mx-auto">
          {NAV_ITEMS.map((item) => {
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
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

