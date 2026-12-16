import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Edit3, Megaphone, PauseCircle, Plus, Trash2, X } from 'lucide-react';
import { api } from '../../services/api';
import type { AnnouncementRecord, GeneralStatus } from '../../types/gardenind';

interface AnnouncementManagementProps {
  announcements: AnnouncementRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const inputCls =
  'w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]';

export const AnnouncementManagement: React.FC<AnnouncementManagementProps> = ({
  announcements,
  loading,
  onRefresh,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AnnouncementRecord | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pubDate, setPubDate] = useState('');
  const [status, setStatus] = useState<GeneralStatus>('ACTIVE');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementRecord | null>(null);

  const openCreate = () => {
    setEditingItem(null);
    setTitle('');
    setContent('');
    setPubDate(new Date().toISOString().slice(0, 10));
    setStatus('ACTIVE');
    setFormOpen(true);
  };

  const openEdit = (item: AnnouncementRecord) => {
    setEditingItem(item);
    setTitle(item.TITLE);
    setContent(item.CONTENT);
    setPubDate(item.PUBLICATION_DATE);
    setStatus(item.STATUS);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        TITLE: title,
        CONTENT: content,
        PUBLICATION_DATE: pubDate,
        STATUS: status,
      };
      if (editingItem) {
        await api.updateAnnouncement(editingItem.ANNOUNCEMENT_ID, payload);
        onToast('success', 'Pengumuman berhasil diperbarui.');
      } else {
        await api.createAnnouncement(payload);
        onToast('success', 'Pengumuman baru berhasil diterbitkan.');
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengumuman.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: AnnouncementRecord) => {
    const nextStatus: GeneralStatus = item.STATUS === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await api.updateAnnouncement(item.ANNOUNCEMENT_ID, {
        TITLE: item.TITLE,
        CONTENT: item.CONTENT,
        PUBLICATION_DATE: item.PUBLICATION_DATE,
        STATUS: nextStatus,
      });
      onToast('success', `Pengumuman diubah menjadi ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengubah status pengumuman.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteAnnouncement(deleteTarget.ANNOUNCEMENT_ID);
      onToast('success', 'Pengumuman berhasil dihapus.');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus pengumuman.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
            Manajemen Pengumuman
          </h1>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
            Sampaikan informasi jadwal racik pupuk, promo pelanggan, dan pembaruan layanan Gardenind.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Buat Pengumuman
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
          Memuat pengumuman...
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-10 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 shadow-sm">
          Belum ada pengumuman. Klik "Buat Pengumuman" untuk menyampaikan info kepada member.
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => (
            <article
              key={item.ANNOUNCEMENT_ID}
              className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-sm"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70">
                  <Megaphone className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F5B841]" aria-hidden="true" />
                  <span className="font-mono tabular-nums">{item.PUBLICATION_DATE}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    {item.STATUS === 'ACTIVE' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
                        <span className="text-[#831843] dark:text-[#F9A8D4]">ACTIVE</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                        <span className="text-amber-800 dark:text-amber-400">INACTIVE</span>
                      </>
                    )}
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold text-[#831843] dark:text-white">
                  {item.TITLE}
                </h2>
                <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/80 leading-relaxed">
                  {item.CONTENT}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(item)}
                  className="px-3 py-1.5 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-medium text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                >
                  {item.STATUS === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  aria-label={`Edit pengumuman ${item.TITLE}`}
                  className="p-2 rounded-lg text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  aria-label={`Hapus pengumuman ${item.TITLE}`}
                  className="p-2 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ann-form-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-lg w-full p-5 sm:p-6 my-4 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2
                id="ann-form-title"
                className="font-display text-xl font-semibold text-[#831843] dark:text-white"
              >
                {editingItem ? 'Edit Pengumuman' : 'Buat Pengumuman Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form pengumuman"
                className="p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="a-title" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Judul Pengumuman *
                </label>
                <input
                  id="a-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="a-content" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Isi Pengumuman *
                </label>
                <textarea
                  id="a-content"
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="a-date" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Tanggal Publikasi
                  </label>
                  <input
                    id="a-date"
                    type="date"
                    value={pubDate}
                    onChange={(e) => setPubDate(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="a-status" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Status
                  </label>
                  <select
                    id="a-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as GeneralStatus)}
                    className={inputCls}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Pengumuman'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-ann-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-red-200 dark:border-red-500/30 max-w-md w-full p-6 shadow-2xl">
            <h2
              id="del-ann-title"
              className="font-display text-xl font-semibold text-red-900 dark:text-red-300 mb-2"
            >
              Hapus Pengumuman?
            </h2>
            <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/80 mb-5">
              Anda yakin ingin menghapus pengumuman <strong>{deleteTarget.TITLE}</strong>?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-red-700 text-white text-sm font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
