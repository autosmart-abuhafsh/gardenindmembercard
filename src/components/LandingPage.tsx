import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Lock, Menu, ShieldCheck, Sprout, X } from 'lucide-react';
import { api } from '../services/api';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeToggle';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigateMemberLogin: () => void;
  onNavigateAdminLogin: () => void;
}

const SERVICES = [
  {
    num: '01',
    title: 'Jasa Racik Pupuk',
    desc: 'Formulasi pupuk terukur yang disesuaikan dengan fase tumbuh serta kebutuhan nutrisi spesifik lahan Anda.',
  },
  {
    num: '02',
    title: 'Penyedia Pupuk Berkualitas',
    desc: 'Pasokan lengkap pupuk tunggal, majemuk, organik, dan pembenah tanah terpercaya untuk kebun dan budidaya.',
  },
  {
    num: '03',
    title: 'Racikan Sesuai Masalah Tanaman',
    desc: 'Penanganan khusus untuk kendala daun menguning, keriting daun, rontok bunga, hingga perakaran lemah.',
  },
  {
    num: '04',
    title: 'Jasa Pembibitan',
    desc: 'Penyediaan serta penyiapan bibit sehat dan seragam untuk berbagai komoditas hortikultura dan hias.',
  },
  {
    num: '05',
    title: 'Pendampingan Kebutuhan Tanaman',
    desc: 'Konsultasi berkelanjutan bersama praktisi lapangan Gardenind dari persiapan tanam hingga masa panen.',
  },
];

const SPECIALIZATIONS = [
  {
    title: 'Bunga Hias',
    detail: 'Perawatan daun, pembungaan serempak, dan nutrisi media tanam pot.',
    image: '/src/assets/images/cover_bunga_hias_real.jpg',
    alt: 'Bunga hias petunia merah muda mekar di pot terakota kebun pembibitan',
  },
  {
    title: 'Tanaman Porang',
    detail: 'Program nutrisi fase vegetatif hingga pemadatan serta pembesaran umbi.',
    image: '/src/assets/images/cover_porang_real.jpg',
    alt: 'Tanaman porang Amorphophallus muelleri berdaun hijau segar di kebun budidaya',
  },
  {
    title: 'Tanaman Sayuran',
    detail: 'Keseimbangan unsur hara untuk pertumbuhan cepat dan hasil daun segar.',
    image: '/src/assets/images/cover_sayuran_real.jpg',
    alt: 'Budidaya tanaman sayuran sawi dan pakcoy segar di kebun hortikultura Indonesia',
  },
  {
    title: 'Lombok Besar',
    detail: 'Pencegahan keriting daun, rontok bakal buah, dan penguatan bobot cabai.',
    image: '/src/assets/images/cover_lombok_besar_real.jpg',
    alt: 'Buah cabai merah besar segar yang tumbuh lebat di pohon cabai',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onNavigateMemberLogin,
  onNavigateAdminLogin,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [publicInfo, setPublicInfo] = useState({
    businessName: 'Gardenind — Garden Flower Indah',
    tagline: 'Your Trusted Gardening Partner.',
    ownerNames: 'Indah Nilasari, S.Pd. & Agus Supaat, S.Pd.',
  });

  useEffect(() => {
    let active = true;
    api
      .getPublicInfo()
      .then((info) => {
        if (!active) return;
        setPublicInfo((prev) => ({
          businessName: info.businessName || prev.businessName,
          tagline: info.tagline || prev.tagline,
          ownerNames: info.ownerNames || prev.ownerNames,
        }));
      })
      .catch(() => {
        // Keep immediate default values on transient offline state
      });
    return () => {
      active = false;
    };
  }, []);

  const ownerList = publicInfo.ownerNames
    .split(/&|,|\n/)
    .map((name, idx, arr) => {
      const trimmed = name.trim();
      if (!trimmed) return '';
      if (trimmed.toLowerCase() === 's.pd.' && idx > 0) return '';
      if (arr[idx + 1]?.trim().toLowerCase() === 's.pd.') {
        return `${trimmed}, S.Pd.`;
      }
      return trimmed;
    })
    .filter(Boolean);

  return (
    <div className="min-h-screen text-[#2E1021] dark:text-[#FDF2F8] flex flex-col overflow-x-clip">
      {/* Top Bar: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#FFF7FA]/90 dark:bg-[#140910]/90 backdrop-blur-md border-b border-[#BE185D]/12 dark:border-pink-400/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#beranda"
            onClick={() => setMobileNavOpen(false)}
            className="flex items-center gap-2 sm:gap-2.5 text-[#831843] dark:text-[#FBCFE8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#BE185D] rounded-lg"
          >
            <BrandMark className="w-8 h-8" variant={theme === 'dark' ? 'gold' : 'rose'} />
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight">GARDENIND</span>
          </a>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7 text-sm font-medium text-[#6D3B54] dark:text-[#FBCFE8]/80">
            <a href="#layanan" className="hover:text-[#BE185D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Layanan
            </a>
            <a href="#spesialisasi" className="hover:text-[#BE185D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Spesialisasi
            </a>
            <a href="#pengelola" className="hover:text-[#BE185D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pengelola
            </a>
            <button
              type="button"
              onClick={onNavigateAdminLogin}
              className="hover:text-[#BE185D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login Admin
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} compact />
            <button
              type="button"
              onClick={onNavigateMemberLogin}
              className="px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#9D174D] via-[#BE185D] to-[#DB2777] hover:from-[#831843] hover:to-[#BE185D] rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login Member
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileNavOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileNavOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="md:hidden border-t border-[#BE185D]/12 dark:border-pink-400/15 bg-white/95 dark:bg-[#1A0C15]/95 backdrop-blur-md px-4 py-3 space-y-1 shadow-lg"
          >
            <a
              href="#layanan"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#2E1021] dark:text-[#FDF2F8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522]"
            >
              Layanan
            </a>
            <a
              href="#spesialisasi"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#2E1021] dark:text-[#FDF2F8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522]"
            >
              Spesialisasi Tanaman
            </a>
            <a
              href="#pengelola"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#2E1021] dark:text-[#FDF2F8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522]"
            >
              Profil Pengelola
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onNavigateAdminLogin();
              }}
              className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[#831843] dark:text-[#F9A8D4] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
              Login Admin
            </button>
          </nav>
        )}
      </header>

      <main id="beranda" className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-sm font-semibold text-[#BE185D] dark:text-[#F472B6] tracking-wide mb-3">
                Garden Flower Indah · Portal Keanggotaan Resmi
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold tracking-tight leading-[1.08] mb-4 bg-gradient-to-r from-[#831843] via-[#DB2777] to-[#9D174D] dark:from-[#FDF2F8] dark:via-[#F472B6] dark:to-[#FDA4AF] bg-clip-text text-transparent animate-gradient-text"
                style={{ textWrap: 'balance' }}
              >
                GARDENIND MEMBER HUB
              </h1>
              <p className="font-display text-xl sm:text-2xl text-[#BE185D] dark:text-[#F5B841] font-medium mb-5">
                {publicInfo.tagline}
              </p>
              <p className="text-base text-[#2E1021]/85 dark:text-[#FDF2F8]/80 leading-relaxed max-w-xl mb-8">
                Portal digital khusus pelanggan Gardenind untuk mengakses informasi, layanan, katalog, dan berbagai
                perpustakaan URL penting secara praktis dalam satu tempat.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 mb-6">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onNavigateMemberLogin}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold rounded-xl shadow-md shadow-pink-600/20 transition-all whitespace-nowrap cursor-pointer"
                >
                  Login Member
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onNavigateAdminLogin}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] bg-white/90 dark:bg-[#1F0F19]/90 hover:bg-[#FCE7F3] dark:hover:bg-[#2E1525] text-[#831843] dark:text-[#FBCFE8] border border-[#BE185D]/25 dark:border-pink-400/25 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
                  Login Admin
                </motion.button>
              </div>

              <div className="flex items-start gap-2.5 text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 pt-4 border-t border-[#BE185D]/15 dark:border-pink-400/15">
                <Lock className="w-4 h-4 text-[#DB2777] dark:text-[#F5B841] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Keanggotaan hanya tersedia bagi pelanggan yang telah didaftarkan oleh Admin Gardenind.
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.12 }}
              className="lg:col-span-6"
            >
              <div className="h-full min-h-[260px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[#BE185D]/20 dark:border-pink-400/25 bg-gradient-to-br from-[#831843] to-[#BE185D] shadow-xl shadow-pink-900/10">
                <img
                  src="/src/assets/images/hero_nursery_real.jpg"
                  alt="Rumah kaca dan deretan pot gantung bunga hias pembibitan Garden Flower Indah"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>
          </div>
        </section>

        {/* Layanan Utama Section */}
        <section id="layanan" className="scroll-mt-20 bg-white/80 dark:bg-[#1A0C15]/80 backdrop-blur-sm border-y border-[#BE185D]/12 dark:border-pink-400/15 py-12 sm:py-14 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-semibold text-[#DB2777] dark:text-[#F472B6] mb-2">Layanan Terpadu Gardenind</p>
              <h2 className="font-display text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8] tracking-tight">
                Solusi Pupuk, Racikan Khusus, dan Pembibitan
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {SERVICES.map((service, idx) => (
                <motion.div
                  key={service.num}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  whileHover={{ y: -3 }}
                  className="p-6 rounded-2xl bg-gradient-to-br from-[#FFF7FA] to-[#FCE7F3]/50 dark:from-[#26121F] dark:to-[#1D0D17] border border-[#BE185D]/12 dark:border-pink-400/15 flex flex-col justify-between transition-shadow hover:shadow-md hover:shadow-pink-500/10"
                >
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#DB2777] dark:text-[#F5B841] tabular-nums">
                      {service.num}
                    </span>
                    <h3 className="font-display text-xl font-semibold text-[#831843] dark:text-[#FDF2F8] mt-2 mb-2.5">
                      {service.title}
                    </h3>
                    <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/75 leading-relaxed">{service.desc}</p>
                  </div>
                </motion.div>
              ))}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: 0.3 }}
                whileHover={{ y: -3 }}
                className="p-6 rounded-2xl bg-gradient-to-br from-[#831843] via-[#BE185D] to-[#EC4899] text-white flex flex-col justify-between shadow-lg shadow-pink-700/20"
              >
                <div>
                  <Sprout className="w-6 h-6 text-[#FDE68A] mb-3" aria-hidden="true" />
                  <h3 className="font-display text-xl font-semibold mb-2.5">
                    Akses Digital Member
                  </h3>
                  <p className="text-sm text-pink-50/90 leading-relaxed">
                    Seluruh pelanggan terdaftar memperoleh kartu identitas digital serta akses langsung ke Perpustakaan URL
                    resmi Gardenind.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateMemberLogin}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#FDE68A] hover:text-white transition-colors cursor-pointer self-start"
                >
                  Masuk ke Portal Member
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Spesialisasi Tanaman */}
        <section id="spesialisasi" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#DB2777] dark:text-[#F472B6] mb-2">Pengalaman & Spesialisasi Lapangan</p>
              <h2 className="font-display text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8] tracking-tight">
                Fokus Komoditas & Perawatan Tanaman
              </h2>
            </div>
            <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 max-w-md">
              Didukung pengalaman praktik lapangan untuk tanaman hias maupun komoditas budidaya produktif.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {SPECIALIZATIONS.map((item, idx) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                whileHover={{ y: -4 }}
                className="rounded-2xl overflow-hidden bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/12 dark:border-pink-400/15 flex flex-col shadow-sm hover:shadow-md hover:shadow-pink-500/10 transition-shadow"
              >
                <div className="aspect-[4/3] bg-[#FCE7F3] dark:bg-[#2D1524] overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="p-5 flex-1">
                  <h3 className="font-display text-lg font-semibold text-[#831843] dark:text-[#FDF2F8] mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 leading-relaxed">{item.detail}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Profil Pengelola */}
        <section id="pengelola" className="scroll-mt-20 relative overflow-hidden bg-[#831843] dark:bg-[#290B1A] text-white py-12 sm:py-14">
          <img
            src="/src/assets/images/cover_katalog_produk_real.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#831843]/95 via-[#9D174D]/90 to-[#BE185D]/88 dark:from-[#290B1A]/95 dark:via-[#500724]/92 dark:to-[#831843]/88 pointer-events-none"
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-[#FDE68A] mb-2">Garden Flower Indah — GARDENIND</p>
              <h2 className="font-display text-3xl font-semibold mb-4">
                Dikelola Langsung oleh Praktisi & Pendidik Pertanian
              </h2>
              <p className="text-sm sm:text-base text-pink-50/85 leading-relaxed max-w-2xl mb-6">
                Gardenind hadir untuk membangun kemitraan jangka panjang bersama pelanggan setia melalui penyediaan nutrisi
                tanaman yang tepat sasaran, pendampingan ramah, dan akses informasi digital yang tertata rapi.
              </p>
              <div className="flex flex-wrap gap-6 text-sm">
                {(ownerList.length > 0 ? ownerList : ['Indah Nilasari, S.Pd.', 'Agus Supaat, S.Pd.']).map((owner) => (
                  <div key={owner} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F9A8D4] shrink-0" aria-hidden="true" />
                    <span className="font-semibold">{owner}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6">
              <h3 className="font-display text-xl font-semibold text-[#FDE68A] mb-2">
                Sudah Terdaftar Sebagai Member?
              </h3>
              <p className="text-sm text-pink-50/85 leading-relaxed mb-5">
                Gunakan ID Member (contoh: <span className="font-mono">GDI-2026-0001</span>) dan kata sandi yang
                diberikan oleh Admin Gardenind untuk masuk.
              </p>
              <button
                type="button"
                onClick={onNavigateMemberLogin}
                className="w-full py-3 px-5 bg-gradient-to-r from-[#EC4899] to-[#F472B6] hover:from-[#DB2777] hover:to-[#EC4899] text-white font-semibold text-sm rounded-xl shadow-md transition-all cursor-pointer"
              >
                Masuk Portal Member
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#FFF7FA]/85 dark:bg-[#140910]/85 border-t border-[#BE185D]/12 dark:border-pink-400/15 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70">
          <span>© 2026 Gardenind — Garden Flower Indah. Hak cipta dilindungi.</span>
          <span>Portal Keanggotaan Resmi Pelanggan Terdaftar</span>
        </div>
      </footer>
    </div>
  );
};

