import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink, Eye, RefreshCw, Search, X } from 'lucide-react';
import { filterAndSortUrls } from '../../lib/gardenindLogic';
import type { CategoryRecord, UrlLibraryRecord } from '../../types/gardenind';
import { BotanicalIcon } from '../BotanicalIcon';

interface MemberUrlLibraryProps {
  urls: UrlLibraryRecord[];
  categories: CategoryRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export const MemberUrlLibrary: React.FC<MemberUrlLibraryProps> = ({
  urls,
  categories,
  loading,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<'order' | 'newest'>('order');
  const [previewItem, setPreviewItem] = useState<UrlLibraryRecord | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const categoriesMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of categories) {
      map[c.CATEGORY_ID] = c.CATEGORY_NAME;
    }
    return map;
  }, [categories]);

  const visibleUrls = useMemo(() => {
    return filterAndSortUrls(urls, {
      search,
      categoryId: selectedCategory,
      sortBy,
      onlyActive: true,
      categoriesMap,
    });
  }, [urls, search, selectedCategory, sortBy, categoriesMap]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
            GARDENIND DIGITAL LIBRARY
          </h1>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/80 mt-2 leading-relaxed">
            Perpustakaan Digital Gardenind merupakan pusat informasi dan kumpulan tautan penting yang disediakan khusus
            untuk pelanggan terdaftar. Temukan katalog, layanan, formulir pemesanan, informasi pupuk, dan berbagai sumber
            informasi tanaman melalui satu tempat.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white/90 dark:bg-[#1F0F19] border border-[#BE185D]/20 dark:border-pink-400/25 hover:bg-[#FCE7F3] dark:hover:bg-[#291522] text-[#831843] dark:text-[#FBCFE8] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          Muat Ulang Library
        </button>
      </div>

      {/* Search, Sort & Category Filter Bar */}
      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-4 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6D3B54]/60 dark:text-[#FBCFE8]/50 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari judul atau deskripsi tautan"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul URL, pupuk, porang, lombok besar..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-[#FFF7FA] dark:bg-[#140910] text-sm text-[#2E1021] dark:text-[#FDF2F8] focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
            />
          </div>
          <div className="sm:w-52">
            <label htmlFor="lib-sort" className="sr-only">
              Urutkan tautan
            </label>
            <select
              id="lib-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'order' | 'newest')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm text-[#2E1021] dark:text-[#FDF2F8] focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
            >
              <option value="order">Urutan Rekomendasi</option>
              <option value="newest">Terbaru Ditambahkan</option>
            </select>
          </div>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar md:flex-wrap md:overflow-visible pb-0.5 md:pb-0">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-gradient-to-r from-[#831843] to-[#BE185D] text-white shadow-sm'
                : 'bg-[#FFF7FA] dark:bg-[#291522] text-[#6D3B54] dark:text-[#FBCFE8]/80 hover:text-[#831843] dark:hover:text-white'
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => (
            <button
              key={cat.CATEGORY_ID}
              type="button"
              onClick={() => setSelectedCategory(cat.CATEGORY_ID)}
              className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                selectedCategory === cat.CATEGORY_ID
                  ? 'bg-gradient-to-r from-[#831843] to-[#BE185D] text-white shadow-sm'
                  : 'bg-[#FFF7FA] dark:bg-[#291522] text-[#6D3B54] dark:text-[#FBCFE8]/80 hover:text-[#831843] dark:hover:text-white'
              }`}
            >
              {cat.CATEGORY_NAME}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive URL Cards Grid: 1 col mobile, 2 col tablet, 3 col desktop */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-96 rounded-2xl bg-white/80 dark:bg-[#1F0F19]/80 border border-[#BE185D]/12 dark:border-pink-400/15 animate-pulse" />
          ))}
        </div>
      ) : visibleUrls.length === 0 ? (
        <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#831843] dark:text-white">Tidak ada tautan yang cocok dengan pencarian Anda.</p>
          <p className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70">
            Coba ubah kata kunci pencarian atau pilih kategori "Semua Kategori".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleUrls.map((item, idx) => {
            const categoryName = categoriesMap[item.CATEGORY_ID] || 'Umum';
            return (
              <motion.article
                key={item.URL_ID}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -3 }}
                className="bg-white/92 dark:bg-[#1F0F19]/92 rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 overflow-hidden flex flex-col hover:border-[#BE185D]/40 dark:hover:border-pink-400/40 shadow-sm hover:shadow-md hover:shadow-pink-500/10 transition-all"
              >
                <div className="aspect-[4/3] bg-[#FCE7F3] dark:bg-[#291522] overflow-hidden">
                  {item.COVER_IMAGE ? (
                    <img
                      src={item.COVER_IMAGE}
                      alt={item.TITLE}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#831843] to-[#BE185D] text-white p-6 text-center">
                      <BotanicalIcon name={item.ICON} className="w-10 h-10 text-[#FDE68A] mb-2" />
                      <span className="text-xs text-pink-100">{categoryName}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-[#DB2777] dark:text-[#F472B6] mb-2">
                      <BotanicalIcon name={item.ICON} className="w-4 h-4 shrink-0" />
                      <span>Kategori: {categoryName}</span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white leading-snug mb-2">
                      {item.TITLE}
                    </h2>

                    <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/80 leading-relaxed">
                      {item.SHORT_DESCRIPTION}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#FFF7FA] dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] text-[#831843] dark:text-[#FBCFE8] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      LIHAT PRATINJAU
                    </button>
                    <a
                      href={item.DESTINATION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#9D174D] to-[#DB2777] hover:from-[#831843] hover:to-[#BE185D] text-white text-xs font-semibold transition-all whitespace-nowrap"
                    >
                      BUKA LINK
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Internal Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-preview-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/20 dark:border-pink-400/25 max-w-lg w-full my-4 overflow-hidden shadow-2xl max-h-[90dvh] overflow-y-auto"
          >
            <div className="aspect-[16/9] bg-[#FCE7F3] dark:bg-[#291522] relative">
              {previewItem.COVER_IMAGE ? (
                <img
                  src={previewItem.COVER_IMAGE}
                  alt={previewItem.TITLE}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#831843] to-[#BE185D] text-[#FDE68A]">
                  <BotanicalIcon name={previewItem.ICON} className="w-12 h-12" />
                </div>
              )}
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Tutup jendela pratinjau"
                className="absolute top-3 right-3 p-2 rounded-full bg-black/55 text-white hover:bg-black/75 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[#DB2777] dark:text-[#F472B6]">
                <BotanicalIcon name={previewItem.ICON} className="w-4 h-4" />
                <span>{categoriesMap[previewItem.CATEGORY_ID] || 'Gardenind Digital Library'}</span>
              </div>

              <h2 id="member-preview-title" className="font-display text-2xl font-semibold text-[#831843] dark:text-white">
                {previewItem.TITLE}
              </h2>

              <p className="text-sm text-[#2E1021]/85 dark:text-[#FBCFE8]/85 leading-relaxed">
                {previewItem.FULL_DESCRIPTION || previewItem.SHORT_DESCRIPTION}
              </p>

              <div className="p-3 rounded-xl bg-[#FFF7FA] dark:bg-[#140910] border border-[#BE185D]/15 dark:border-pink-400/20">
                <div className="text-[11px] font-medium text-[#6D3B54] dark:text-[#FBCFE8]/65 mb-0.5">URL Tujuan</div>
                <div className="font-mono text-xs text-[#831843] dark:text-[#F9A8D4] break-all">
                  {previewItem.DESTINATION_URL}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#2E1021] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                >
                  Tutup
                </button>
                <a
                  href={previewItem.DESTINATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#831843] to-[#DB2777] hover:from-[#9D174D] hover:to-[#EC4899] text-white text-sm font-semibold"
                >
                  BUKA LINK SEKARANG
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

