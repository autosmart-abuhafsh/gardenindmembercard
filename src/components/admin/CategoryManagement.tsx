import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Edit3, PauseCircle, Plus, Trash2, X } from 'lucide-react';
import { api } from '../../services/api';
import type { CategoryRecord, GeneralStatus } from '../../types/gardenind';
import { BotanicalIcon, ICON_OPTIONS } from '../BotanicalIcon';

interface CategoryManagementProps {
  categories: CategoryRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const inputCls =
  'w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]';

export const CategoryManagement: React.FC<CategoryManagementProps> = ({
  categories,
  loading,
  onRefresh,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRecord | null>(null);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [icon, setIcon] = useState('Folder');
  const [status, setStatus] = useState<GeneralStatus>('ACTIVE');
  const [order, setOrder] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CategoryRecord | null>(null);

  const openCreate = () => {
    setEditingCat(null);
    setName('');
    setDesc('');
    setIcon('Folder');
    setStatus('ACTIVE');
    setOrder(categories.length + 1);
    setFormOpen(true);
  };

  const openEdit = (cat: CategoryRecord) => {
    setEditingCat(cat);
    setName(cat.CATEGORY_NAME);
    setDesc(cat.CATEGORY_DESCRIPTION);
    setIcon(cat.ICON);
    setStatus(cat.STATUS);
    setOrder(cat.DISPLAY_ORDER);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        CATEGORY_NAME: name,
        CATEGORY_DESCRIPTION: desc,
        ICON: icon,
        STATUS: status,
        DISPLAY_ORDER: order,
      };
      if (editingCat) {
        await api.updateCategory(editingCat.CATEGORY_ID, payload);
        onToast('success', `Kategori "${name}" berhasil diperbarui.`);
      } else {
        await api.createCategory(payload);
        onToast('success', `Kategori "${name}" berhasil ditambahkan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteCategory(deleteTarget.CATEGORY_ID);
      onToast('success', `Kategori "${deleteTarget.CATEGORY_NAME}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus kategori.');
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
            Manajemen Kategori
          </h1>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
            Kelola pengelompokan Perpustakaan URL Gardenind termasuk 13 kategori awal.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Kategori
        </button>
      </div>

      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
            Memuat kategori...
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
              {categories.map((cat) => (
                <div key={cat.CATEGORY_ID} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BotanicalIcon name={cat.ICON} className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-[#831843] dark:text-white truncate">
                          {cat.CATEGORY_NAME}
                        </div>
                        <div className="text-[11px] font-mono text-[#6D3B54] dark:text-[#FBCFE8]/65 tabular-nums">
                          Urutan #{cat.DISPLAY_ORDER}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0">
                      {cat.STATUS === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#831843] dark:text-[#F9A8D4]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
                          ACTIVE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-400">
                          <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          INACTIVE
                        </span>
                      )}
                    </span>
                  </div>
                  {cat.CATEGORY_DESCRIPTION && (
                    <p className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75 leading-relaxed">
                      {cat.CATEGORY_DESCRIPTION}
                    </p>
                  )}
                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label={`Edit kategori ${cat.CATEGORY_NAME}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-medium text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      aria-label={`Hapus kategori ${cat.CATEGORY_NAME}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-medium text-red-700 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FDF2F8]/80 dark:bg-[#291522] text-xs text-[#6D3B54] dark:text-[#FBCFE8]/80 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Urutan</th>
                    <th className="py-3 px-4 font-semibold">Nama Kategori</th>
                    <th className="py-3 px-4 font-semibold">Deskripsi</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
                  {categories.map((cat) => (
                    <tr key={cat.CATEGORY_ID} className="hover:bg-[#FDF2F8]/60 dark:hover:bg-[#291522]/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 tabular-nums">
                        {cat.DISPLAY_ORDER}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 font-medium text-[#831843] dark:text-white">
                          <BotanicalIcon name={cat.ICON} className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6] shrink-0" />
                          <span>{cat.CATEGORY_NAME}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75 max-w-md">
                        {cat.CATEGORY_DESCRIPTION || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {cat.STATUS === 'ACTIVE' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#831843] dark:text-[#F9A8D4]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
                            ACTIVE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
                            <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            INACTIVE
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            aria-label={`Edit kategori ${cat.CATEGORY_NAME}`}
                            className="p-2 rounded-lg text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cat)}
                            aria-label={`Hapus kategori ${cat.CATEGORY_NAME}`}
                            className="p-2 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-form-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2
                id="cat-form-title"
                className="font-display text-xl font-semibold text-[#831843] dark:text-white"
              >
                {editingCat ? 'Edit Kategori' : 'Tambah Kategori Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form kategori"
                className="p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="c-name" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Nama Kategori *
                </label>
                <input
                  id="c-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="c-desc" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Deskripsi
                </label>
                <textarea
                  id="c-desc"
                  rows={2}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="c-icon" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Ikon
                  </label>
                  <select
                    id="c-icon"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
                  >
                    {ICON_OPTIONS.map((ic) => (
                      <option key={ic} value={ic}>
                        {ic}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="c-status" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Status
                  </label>
                  <select
                    id="c-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as GeneralStatus)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="c-order" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Urutan
                  </label>
                  <input
                    id="c-order"
                    type="number"
                    min={1}
                    value={order}
                    onChange={(e) => setOrder(Number(e.target.value) || 1)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
                  />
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
                  {submitting ? 'Menyimpan...' : 'Simpan'}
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
          aria-labelledby="del-cat-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-red-200 dark:border-red-500/30 max-w-md w-full p-6 shadow-2xl">
            <h2
              id="del-cat-title"
              className="font-display text-xl font-semibold text-red-900 dark:text-red-300 mb-2"
            >
              Hapus Kategori?
            </h2>
            <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/80 mb-5">
              Anda yakin ingin menghapus kategori <strong>{deleteTarget.CATEGORY_NAME}</strong>?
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
