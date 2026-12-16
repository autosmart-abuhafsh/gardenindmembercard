import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  PauseCircle,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import type { CategoryRecord, PublicationStatus, UrlLibraryRecord } from '../../types/gardenind';
import { BotanicalIcon, COVER_PRESETS, ICON_OPTIONS } from '../BotanicalIcon';

interface UrlLibraryManagementProps {
  urls: UrlLibraryRecord[];
  categories: CategoryRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const inputCls =
  'w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]';

export const UrlLibraryManagement: React.FC<UrlLibraryManagementProps> = ({
  urls,
  categories,
  loading,
  onRefresh,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingUrl, setEditingUrl] = useState<UrlLibraryRecord | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.CATEGORY_ID || 'CAT-001');
  const [shortDesc, setShortDesc] = useState('');
  const [fullDesc, setFullDesc] = useState('');
  const [destUrl, setDestUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [coverImage, setCoverImage] = useState(COVER_PRESETS[0].path);
  const [icon, setIcon] = useState('Package');
  const [pubStatus, setPubStatus] = useState<PublicationStatus>('ACTIVE');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const [previewCard, setPreviewCard] = useState<UrlLibraryRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UrlLibraryRecord | null>(null);

  const categoryMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of categories) {
      map[c.CATEGORY_ID] = c.CATEGORY_NAME;
    }
    return map;
  }, [categories]);

  const filteredUrls = useMemo(() => {
    const q = search.trim().toLowerCase();
    return urls.filter((item) => {
      if (statusFilter !== 'ALL' && item.PUBLICATION_STATUS !== statusFilter) return false;
      if (!q) return true;
      const cat = (categoryMap[item.CATEGORY_ID] || '').toLowerCase();
      return (
        item.TITLE.toLowerCase().includes(q) ||
        item.SHORT_DESCRIPTION.toLowerCase().includes(q) ||
        cat.includes(q)
      );
    });
  }, [urls, search, statusFilter, categoryMap]);

  const openCreateModal = () => {
    setEditingUrl(null);
    setTitle('');
    setCategoryId(categories[0]?.CATEGORY_ID || 'CAT-001');
    setShortDesc('');
    setFullDesc('');
    setDestUrl('https://');
    setPreviewUrl('');
    setCoverImage(COVER_PRESETS[0].path);
    setIcon('Package');
    setPubStatus('ACTIVE');
    setDisplayOrder(urls.length + 1);
    setFormOpen(true);
  };

  const openEditModal = (item: UrlLibraryRecord) => {
    setEditingUrl(item);
    setTitle(item.TITLE);
    setCategoryId(item.CATEGORY_ID);
    setShortDesc(item.SHORT_DESCRIPTION);
    setFullDesc(item.FULL_DESCRIPTION);
    setDestUrl(item.DESTINATION_URL);
    setPreviewUrl(item.PREVIEW_URL);
    setCoverImage(item.COVER_IMAGE);
    setIcon(item.ICON);
    setPubStatus(item.PUBLICATION_STATUS);
    setDisplayOrder(item.DISPLAY_ORDER);
    setFormOpen(true);
  };

  const openPreviewFromForm = () => {
    setPreviewCard({
      URL_ID: editingUrl?.URL_ID || 'PRATINJAU',
      TITLE: title || 'Judul Tautan Gardenind',
      CATEGORY_ID: categoryId,
      SHORT_DESCRIPTION: shortDesc || 'Deskripsi singkat tautan.',
      FULL_DESCRIPTION: fullDesc || shortDesc || 'Deskripsi lengkap pratinjau kartu URL.',
      DESTINATION_URL: destUrl || 'https://gardenind.example.com',
      PREVIEW_URL: previewUrl,
      COVER_IMAGE: coverImage,
      ICON: icon,
      PUBLICATION_STATUS: pubStatus,
      DISPLAY_ORDER: displayOrder,
      CREATED_AT: new Date().toISOString(),
      UPDATED_AT: new Date().toISOString(),
    });
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        TITLE: title,
        CATEGORY_ID: categoryId,
        SHORT_DESCRIPTION: shortDesc,
        FULL_DESCRIPTION: fullDesc,
        DESTINATION_URL: destUrl,
        PREVIEW_URL: previewUrl,
        COVER_IMAGE: coverImage,
        ICON: icon,
        PUBLICATION_STATUS: pubStatus,
        DISPLAY_ORDER: displayOrder,
      };
      if (editingUrl) {
        await api.updateUrl(editingUrl.URL_ID, payload);
        onToast('success', `URL "${title}" berhasil diperbarui.`);
      } else {
        await api.createUrl(payload);
        onToast('success', `URL "${title}" berhasil ditambahkan ke Perpustakaan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan URL Library.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUrl = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteUrl(deleteTarget.URL_ID);
      onToast('success', `URL "${deleteTarget.TITLE}" berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus URL.');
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
            Manajemen URL Library
          </h1>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
            Kelola kartu tautan digital, pratinjau sebelum terbit, dan status publikasi untuk Member.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah URL
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#6D3B54] dark:text-pink-300/60 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari URL Library"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul URL, deskripsi, atau kategori..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-[#FDF2F8]/60 dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#FDF2F8] dark:bg-[#291522] rounded-xl overflow-x-auto no-scrollbar">
          {['ALL', 'ACTIVE', 'DRAFT', 'INACTIVE'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white shadow-xs'
                  : 'text-[#6D3B54] dark:text-[#FBCFE8]/75 hover:text-[#831843] dark:hover:text-white'
              }`}
            >
              {st === 'ALL' ? 'Semua Status' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Card Grid */}
      {loading ? (
        <div className="p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
          Memuat URL Library...
        </div>
      ) : filteredUrls.length === 0 ? (
        <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-10 text-center space-y-3 shadow-sm">
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75">
            Belum ada kartu URL pada filter ini.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Tambah URL Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredUrls.map((item) => (
            <article
              key={item.URL_ID}
              className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 overflow-hidden flex flex-col shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="aspect-[4/3] bg-[#FCE7F3] dark:bg-[#291522] relative overflow-hidden">
                {item.COVER_IMAGE ? (
                  <img
                    src={item.COVER_IMAGE}
                    alt={item.TITLE}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#831843] to-[#BE185D] text-white/85 p-4 text-center">
                    <BotanicalIcon name={item.ICON} className="w-8 h-8 text-[#FDE68A] mb-2" />
                    <span className="text-xs font-medium">{categoryMap[item.CATEGORY_ID] || 'Gardenind'}</span>
                  </div>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/75 mb-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#BE185D] dark:text-[#F472B6]">
                      <BotanicalIcon name={item.ICON} className="w-3.5 h-3.5" />
                      {categoryMap[item.CATEGORY_ID] || item.CATEGORY_ID}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold">
                      {item.PUBLICATION_STATUS === 'ACTIVE' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
                      ) : item.PUBLICATION_STATUS === 'DRAFT' ? (
                        <FileText className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F5B841]" aria-hidden="true" />
                      ) : (
                        <PauseCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                      )}
                      {item.PUBLICATION_STATUS}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white leading-snug mb-1.5">
                    {item.TITLE}
                  </h2>
                  <p className="text-sm text-[#2E1021]/75 dark:text-[#FBCFE8]/75 line-clamp-2 leading-relaxed">
                    {item.SHORT_DESCRIPTION}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#BE185D]/10 dark:border-pink-400/15 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewCard(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FDF2F8] dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] text-[#831843] dark:text-[#FBCFE8] text-xs font-semibold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Pratinjau
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.TITLE}`}
                      className="p-2 rounded-lg text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Hapus ${item.TITLE}`}
                      className="p-2 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add/Edit URL Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="url-form-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-2xl w-full p-5 sm:p-6 my-4 sm:my-8 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2
                id="url-form-title"
                className="font-display text-xl font-semibold text-[#831843] dark:text-white"
              >
                {editingUrl ? `Edit URL — ${editingUrl.URL_ID}` : 'Tambah URL Library'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup formulir URL"
                className="p-1.5 rounded-lg text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#831843] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUrl} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="u-title" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Judul URL *
                  </label>
                  <input
                    id="u-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: KATALOG PRODUK GARDENIND"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="u-cat" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Kategori *
                  </label>
                  <select
                    id="u-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className={inputCls}
                  >
                    {categories.map((cat) => (
                      <option key={cat.CATEGORY_ID} value={cat.CATEGORY_ID}>
                        {cat.CATEGORY_NAME}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="u-short" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Deskripsi Singkat *
                </label>
                <input
                  id="u-short"
                  type="text"
                  required
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  placeholder="Ringkasan singkat yang tampil pada kartu URL"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="u-full" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Deskripsi Lengkap (Tampil di Modal Pratinjau)
                </label>
                <textarea
                  id="u-full"
                  rows={3}
                  value={fullDesc}
                  onChange={(e) => setFullDesc(e.target.value)}
                  placeholder="Penjelasan mendetail mengenai manfaat atau panduan penggunaan tautan ini"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="u-dest" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    URL Tujuan (HTTP/HTTPS) *
                  </label>
                  <input
                    id="u-dest"
                    type="url"
                    required
                    value={destUrl}
                    onChange={(e) => setDestUrl(e.target.value)}
                    placeholder="https://..."
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="u-prev" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    URL Preview (Opsional)
                  </label>
                  <input
                    id="u-prev"
                    type="url"
                    value={previewUrl}
                    onChange={(e) => setPreviewUrl(e.target.value)}
                    placeholder="https://..."
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="u-cover-preset" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Pilih Cover Bawaan atau URL Gambar
                  </label>
                  <select
                    id="u-cover-preset"
                    value={COVER_PRESETS.some((p) => p.path === coverImage) ? coverImage : 'CUSTOM'}
                    onChange={(e) => {
                      if (e.target.value !== 'CUSTOM') setCoverImage(e.target.value);
                    }}
                    className={`${inputCls} mb-2`}
                  >
                    {COVER_PRESETS.map((p) => (
                      <option key={p.path} value={p.path}>
                        {p.label}
                      </option>
                    ))}
                    <option value="CUSTOM">URL Gambar Kustom / Kosong</option>
                  </select>
                  <input
                    type="text"
                    aria-label="Path atau URL gambar cover"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="/src/assets/images/... atau https://..."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
                  />
                </div>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="u-icon" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                      Ikon Kartu
                    </label>
                    <select
                      id="u-icon"
                      value={icon}
                      onChange={(e) => setIcon(e.target.value)}
                      className={inputCls}
                    >
                      {ICON_OPTIONS.map((ic) => (
                        <option key={ic} value={ic}>
                          {ic}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="u-status" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                        Status Publikasi
                      </label>
                      <select
                        id="u-status"
                        value={pubStatus}
                        onChange={(e) => setPubStatus(e.target.value as PublicationStatus)}
                        className={inputCls}
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="DRAFT">DRAFT</option>
                        <option value="INACTIVE">INACTIVE</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="u-order" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                        Urutan
                      </label>
                      <input
                        id="u-order"
                        type="number"
                        min={1}
                        value={displayOrder}
                        onChange={(e) => setDisplayOrder(Number(e.target.value) || 1)}
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                <button
                  type="button"
                  onClick={openPreviewFromForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FDF2F8] dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] text-[#831843] dark:text-[#FBCFE8] text-sm font-semibold cursor-pointer"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  Pratinjau Kartu
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan URL'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Card Modal */}
      {previewCard && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-preview-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-lg w-full my-4 overflow-hidden shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="aspect-[16/9] bg-[#FCE7F3] dark:bg-[#291522] relative">
              {previewCard.COVER_IMAGE ? (
                <img
                  src={previewCard.COVER_IMAGE}
                  alt={previewCard.TITLE}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#831843] to-[#BE185D] text-[#FDE68A]">
                  <BotanicalIcon name={previewCard.ICON} className="w-12 h-12" />
                </div>
              )}
              <button
                type="button"
                onClick={() => setPreviewCard(null)}
                aria-label="Tutup pratinjau kartu"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/55 text-white hover:bg-black/75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-xs font-medium text-[#DB2777] dark:text-[#F472B6]">
                {categoryMap[previewCard.CATEGORY_ID] || 'Gardenind Library'} · {previewCard.PUBLICATION_STATUS}
              </div>
              <h3 id="admin-preview-title" className="font-display text-2xl font-semibold text-[#831843] dark:text-white">
                {previewCard.TITLE}
              </h3>
              <p className="text-sm text-[#2E1021]/85 dark:text-[#FBCFE8]/85 leading-relaxed">
                {previewCard.FULL_DESCRIPTION || previewCard.SHORT_DESCRIPTION}
              </p>
              <div className="p-3 rounded-xl bg-[#FDF2F8] dark:bg-[#291522] font-mono text-xs text-[#831843] dark:text-[#F9A8D4] break-all">
                {previewCard.DESTINATION_URL}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewCard(null)}
                  className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                >
                  Tutup
                </button>
                <a
                  href={previewCard.DESTINATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold"
                >
                  BUKA LINK SEKARANG
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-url-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-red-200 dark:border-red-500/30 max-w-md w-full p-6 shadow-2xl">
            <h2
              id="del-url-title"
              className="font-display text-xl font-semibold text-red-900 dark:text-red-300 mb-2"
            >
              Hapus Kartu URL?
            </h2>
            <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/80 mb-5">
              Tautan <strong>{deleteTarget.TITLE}</strong> akan dihapus permanen dari Perpustakaan Digital Gardenind.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDeleteUrl}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus URL'}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
