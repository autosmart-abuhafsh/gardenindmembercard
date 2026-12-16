import React from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Clock,
  FolderKanban,
  Link2,
  PauseCircle,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ActivityLogRecord, DashboardStats } from '../../types/gardenind';

interface AdminOverviewProps {
  stats: DashboardStats | null;
  logs: ActivityLogRecord[];
  loading: boolean;
  syncing?: boolean;
  gasConnected?: boolean;
  onSync?: () => void;
  onNavigateTab: (tab: 'members' | 'urls' | 'categories' | 'announcements') => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  stats,
  logs,
  loading,
  syncing = false,
  gasConnected = false,
  onSync,
  onNavigateTab,
}) => {
  if (loading || !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-white/80 dark:bg-[#1F0F19]/80 border border-[#BE185D]/12 dark:border-pink-400/15 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Member',
      value: stats.totalMembers,
      icon: Users,
      tone: 'text-[#831843] dark:text-[#F9A8D4]',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Member Aktif',
      value: stats.activeMembers,
      icon: UserCheck,
      tone: 'text-[#DB2777] dark:text-[#F472B6]',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Member Nonaktif',
      value: stats.inactiveMembers + stats.suspendedMembers,
      icon: PauseCircle,
      tone: 'text-amber-700 dark:text-amber-400',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Member Kedaluwarsa',
      value: stats.expiredMembers,
      icon: Clock,
      tone: 'text-rose-700 dark:text-rose-400',
      action: () => onNavigateTab('members'),
    },
    {
      label: 'Total URL Library',
      value: stats.totalUrls,
      subtext: `${stats.activeUrls} aktif dipublikasikan`,
      icon: Link2,
      tone: 'text-[#BE185D] dark:text-[#F472B6]',
      action: () => onNavigateTab('urls'),
    },
    {
      label: 'Total Kategori',
      value: stats.totalCategories,
      icon: FolderKanban,
      tone: 'text-[#D97706] dark:text-[#F5B841]',
      action: () => onNavigateTab('categories'),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
            Ringkasan Portal Gardenind
          </h1>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
            Pantau statistik keanggotaan, pustaka URL digital, dan aktivitas terbaru pelanggan.
          </p>
        </div>
        {onSync && (
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {syncing ? 'Menyinkronkan...' : gasConnected ? 'Sinkron Apps Script' : 'Segarkan Data'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.label}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.04 }}
              whileHover={{ y: -2 }}
              onClick={card.action}
              className="text-left p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/12 dark:border-pink-400/15 hover:border-[#BE185D]/40 dark:hover:border-pink-400/40 shadow-sm transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                <span className="text-xs font-medium text-[#6D3B54] dark:text-[#FBCFE8]/70 leading-snug">{card.label}</span>
                <Icon className={`w-4 h-4 shrink-0 ${card.tone}`} aria-hidden="true" />
              </div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-white tabular-nums">
                {card.value}
              </div>
              {card.subtext ? (
                <p className="text-[11px] sm:text-xs text-[#DB2777] dark:text-[#F472B6] mt-1 font-medium">{card.subtext}</p>
              ) : null}
            </motion.button>
          );
        })}
      </div>

      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 overflow-hidden shadow-sm">
        <div className="px-4 sm:px-5 py-4 border-b border-[#BE185D]/10 dark:border-pink-400/15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6] shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#831843] dark:text-white truncate">
              Riwayat Aktivitas Terbaru
            </h2>
          </div>
          <span className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65 tabular-nums whitespace-nowrap shrink-0">
            {logs.length} catatan
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
            Belum ada riwayat aktivitas tercatat.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
              {logs.slice(0, 12).map((log) => (
                <div key={log.LOG_ID} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#DB2777] dark:text-[#F472B6]">{log.ACTIVITY_TYPE}</span>
                    <span className="font-mono text-[#6D3B54] dark:text-[#FBCFE8]/70 tabular-nums shrink-0">
                      {new Date(log.TIMESTAMP).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  <div className="text-xs text-[#2E1021] dark:text-[#FDF2F8] leading-relaxed">
                    {log.ACTIVITY_DETAIL}
                  </div>
                  <div className="font-mono text-[11px] text-[#831843] dark:text-[#F9A8D4]">
                    {log.MEMBER_ID}
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FDF2F8]/80 dark:bg-[#291522] text-xs text-[#6D3B54] dark:text-[#FBCFE8]/80 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Waktu</th>
                    <th className="py-2.5 px-4 font-semibold">Aktor</th>
                    <th className="py-2.5 px-4 font-semibold">Jenis</th>
                    <th className="py-2.5 px-4 font-semibold">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
                  {logs.slice(0, 12).map((log) => (
                    <tr key={log.LOG_ID} className="hover:bg-[#FDF2F8]/60 dark:hover:bg-[#291522]/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 whitespace-nowrap tabular-nums">
                        {new Date(log.TIMESTAMP).toLocaleString('id-ID', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#831843] dark:text-[#F9A8D4] whitespace-nowrap">
                        {log.MEMBER_ID}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-[#DB2777] dark:text-[#F472B6] whitespace-nowrap">
                        {log.ACTIVITY_TYPE}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#2E1021] dark:text-[#FDF2F8]">
                        {log.ACTIVITY_DETAIL}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
};
