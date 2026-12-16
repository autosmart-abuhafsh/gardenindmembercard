import type {
  CategoryRecord,
  DashboardStats,
  GardenindDatabase,
  MembershipStatus,
  SettingRecord,
  UrlLibraryRecord,
  UserRecord,
} from '../types/gardenind.js';

export const DEFAULT_CATEGORIES: Array<{
  CATEGORY_ID: string;
  CATEGORY_NAME: string;
  CATEGORY_DESCRIPTION: string;
  ICON: string;
  DISPLAY_ORDER: number;
}> = [
  { CATEGORY_ID: 'CAT-001', CATEGORY_NAME: 'Katalog Produk', CATEGORY_DESCRIPTION: 'Katalog produk pupuk dan perlengkapan taman Gardenind.', ICON: 'Package', DISPLAY_ORDER: 1 },
  { CATEGORY_ID: 'CAT-002', CATEGORY_NAME: 'Informasi Pupuk', CATEGORY_DESCRIPTION: 'Panduan dosis, kandungan unsur hara, dan informasi pupuk.', ICON: 'FlaskConical', DISPLAY_ORDER: 2 },
  { CATEGORY_ID: 'CAT-003', CATEGORY_NAME: 'Jasa Racik Pupuk', CATEGORY_DESCRIPTION: 'Layanan peracikan pupuk khusus sesuai kondisi tanaman.', ICON: 'Beaker', DISPLAY_ORDER: 3 },
  { CATEGORY_ID: 'CAT-004', CATEGORY_NAME: 'Konsultasi Tanaman', CATEGORY_DESCRIPTION: 'Pendampingan dan konsultasi masalah perawatan tanaman.', ICON: 'MessageSquareHeart', DISPLAY_ORDER: 4 },
  { CATEGORY_ID: 'CAT-005', CATEGORY_NAME: 'Jasa Pembibitan', CATEGORY_DESCRIPTION: 'Layanan pembibitan profesional untuk berbagai komoditas.', ICON: 'Sprout', DISPLAY_ORDER: 5 },
  { CATEGORY_ID: 'CAT-006', CATEGORY_NAME: 'Bunga Hias', CATEGORY_DESCRIPTION: 'Perawatan, nutrisi, dan koleksi tanaman bunga hias.', ICON: 'Flower2', DISPLAY_ORDER: 6 },
  { CATEGORY_ID: 'CAT-007', CATEGORY_NAME: 'Tanaman Porang', CATEGORY_DESCRIPTION: 'Panduan budidaya dan pemupukan intensif tanaman porang.', ICON: 'Leaf', DISPLAY_ORDER: 7 },
  { CATEGORY_ID: 'CAT-008', CATEGORY_NAME: 'Tanaman Sayuran', CATEGORY_DESCRIPTION: 'Nutrisi dan perawatan optimal untuk sayuran daun dan buah.', ICON: 'Carrot', DISPLAY_ORDER: 8 },
  { CATEGORY_ID: 'CAT-009', CATEGORY_NAME: 'Spesialis Lombok Besar', CATEGORY_DESCRIPTION: 'Program nutrisi dan penanganan khusus tanaman cabai/lombok besar.', ICON: 'Flame', DISPLAY_ORDER: 9 },
  { CATEGORY_ID: 'CAT-010', CATEGORY_NAME: 'Formulir Pemesanan', CATEGORY_DESCRIPTION: 'Formulir pemesanan pupuk, racikan khusus, dan bibit.', ICON: 'ClipboardList', DISPLAY_ORDER: 10 },
  { CATEGORY_ID: 'CAT-011', CATEGORY_NAME: 'Panduan Tanaman', CATEGORY_DESCRIPTION: 'Artikel praktis dan SOP pemeliharaan kebun pelanggan.', ICON: 'BookOpen', DISPLAY_ORDER: 11 },
  { CATEGORY_ID: 'CAT-012', CATEGORY_NAME: 'Informasi Pelanggan', CATEGORY_DESCRIPTION: 'Info jadwal layanan, pengiriman, dan keuntungan anggota.', ICON: 'Info', DISPLAY_ORDER: 12 },
  { CATEGORY_ID: 'CAT-013', CATEGORY_NAME: 'Lainnya', CATEGORY_DESCRIPTION: 'Tautan dan sumber informasi pendukung lainnya.', ICON: 'Folder', DISPLAY_ORDER: 13 },
];

export const DEFAULT_SETTINGS: Array<{
  SETTING_KEY: string;
  SETTING_VALUE: string;
  DESCRIPTION: string;
}> = [
  { SETTING_KEY: 'BUSINESS_NAME', SETTING_VALUE: 'Gardenind — Garden Flower Indah', DESCRIPTION: 'Nama resmi usaha yang ditampilkan di portal dan kartu member.' },
  { SETTING_KEY: 'BUSINESS_TAGLINE', SETTING_VALUE: 'Your Trusted Gardening Partner.', DESCRIPTION: 'Slogan resmi Gardenind Member Hub.' },
  { SETTING_KEY: 'OWNER_NAMES', SETTING_VALUE: 'Indah Nilasari, S.Pd. & Agus Supaat, S.Pd.', DESCRIPTION: 'Nama pemilik dan pengelola utama Gardenind.' },
  { SETTING_KEY: 'SESSION_EXPIRY_HOURS', SETTING_VALUE: '24', DESCRIPTION: 'Masa berlaku sesi login dalam jam.' },
  { SETTING_KEY: 'WHATSAPP_CONTACT', SETTING_VALUE: '6281200000000', DESCRIPTION: 'Nomor WhatsApp layanan pelanggan Gardenind.' },
];

export function generateNextMemberId(existingMemberIds: string[], year = 2026): string {
  const prefix = `GDI-${year}-`;
  let maxSeq = 0;

  for (const id of existingMemberIds) {
    if (typeof id !== 'string') continue;
    const match = id.trim().toUpperCase().match(new RegExp(`^GDI-${year}-(\\d+)$`));
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(4, '0');
  return `${prefix}${nextSeq}`;
}

export function generateSequentialCode(existingIds: string[], prefix: string, padLength = 3): string {
  let maxSeq = 0;
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escapedPrefix}(\\d+)$`);

  for (const id of existingIds) {
    if (typeof id !== 'string') continue;
    const match = id.trim().toUpperCase().match(pattern);
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(padLength, '0')}`;
}

export function isValidHttpUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidCoverAssetOrUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return true;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return true;
  }
  return isValidHttpUrl(trimmed);
}

export function isValidAdminId(rawId: string): boolean {
  if (!rawId || typeof rawId !== 'string') return false;
  const normalized = rawId.trim().toUpperCase();
  return /^[A-Z0-9_-]{4,32}$/.test(normalized);
}

export function normalizeAdminId(rawId: string): string {
  return String(rawId || '').trim().toLowerCase();
}

export function validateMfaInputFormat(passcode: string, pin: string): { valid: boolean; error?: string } {
  const cleanPass = String(passcode || '').trim();
  const cleanPin = String(pin || '').trim();
  if (!cleanPass || !cleanPin) {
    return { valid: false, error: 'Password MFA dan Kode PIN wajib diisi.' };
  }
  if (!/^\d{4,12}$/.test(cleanPin)) {
    return { valid: false, error: 'Kode PIN harus berupa 4–12 digit angka.' };
  }
  return { valid: true };
}

export function canDeactivateOrDeleteAdmin(
  admins: Array<Pick<UserRecord, 'ID' | 'MEMBERSHIP_STATUS'>>,
  targetId: string,
  actorId: string,
  hasEnvAdmin = false,
): { allowed: boolean; reason?: string } {
  if (targetId === 'ENV-ADMIN') {
    return {
      allowed: false,
      reason: 'Akun Admin Environment dikelola melalui pengaturan secret server dan tidak dapat dihapus atau dinonaktifkan di sini.',
    };
  }
  if (targetId === actorId) {
    return {
      allowed: false,
      reason: 'Anda tidak dapat menghapus atau menonaktifkan akun Admin yang sedang digunakan saat ini.',
    };
  }
  const activeAdminsRemaining = admins.filter(
    (a) => a.ID !== targetId && a.MEMBERSHIP_STATUS === 'ACTIVE',
  ).length;
  if (activeAdminsRemaining === 0 && !hasEnvAdmin) {
    return {
      allowed: false,
      reason: 'Minimal harus tersisa satu akun Admin aktif agar akses dashboard tetap terjaga.',
    };
  }
  return { allowed: true };
}

const ALLOWED_GAS_HOSTS = new Set(['script.google.com', 'script.googleusercontent.com']);

function normalizeGasRawUrlInput(rawUrl: string): string {
  const cleaned = String(rawUrl || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!cleaned) return '';
  if (
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(cleaned) &&
    /^script\.google(usercontent)?\.com\//i.test(cleaned)
  ) {
    return `https://${cleaned}`;
  }
  return cleaned;
}

export function isValidGasWebAppUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = normalizeGasRawUrlInput(rawUrl);
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_GAS_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function maskGasUrl(rawUrl: string): string {
  const normalized = normalizeGasRawUrlInput(rawUrl);
  if (!isValidGasWebAppUrl(normalized)) return '';
  try {
    const parsed = new URL(normalized);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const sIdx = segments.indexOf('s');
    if (sIdx !== -1 && segments[sIdx + 1]) {
      const id = segments[sIdx + 1];
      const prefix = id.slice(0, 6);
      const tail = segments[sIdx + 2] || 'exec';
      return `${parsed.origin}/${segments.slice(0, sIdx + 1).join('/')}/${prefix}•••••/${tail}`;
    }
    return `${parsed.origin}/•••`;
  } catch {
    return '';
  }
}

export function validateGasExecUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
} {
  const trimmed = normalizeGasRawUrlInput(rawUrl);
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URL Web App Apps Script (/exec) wajib diisi.',
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Format URL tidak valid. Contoh: https://script.google.com/macros/s/.../exec',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URL Apps Script harus menggunakan protokol HTTPS.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_GAS_HOSTS.has(host)) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URL harus berasal dari domain resmi script.google.com.',
    };
  }
  if (host === 'script.google.com') {
    if (parsed.pathname.endsWith('/dev')) {
      return {
        valid: false,
        normalizedUrl: '',
        error: 'Gunakan URL deployment produksi yang berakhiran /exec (bukan /dev).',
      };
    }
    if (!parsed.pathname.endsWith('/exec')) {
      return {
        valid: false,
        normalizedUrl: '',
        error: 'URL Web App Apps Script harus berakhiran /exec.',
      };
    }
  }
  return {
    valid: true,
    normalizedUrl: `${parsed.origin}${parsed.pathname}`,
  };
}

export function isRemoteDatabaseEmpty(remote: Partial<GardenindDatabase> | null | undefined): boolean {
  if (!remote) return true;
  const usersCount = Array.isArray(remote.USERS) ? remote.USERS.length : 0;
  const urlsCount = Array.isArray(remote.URL_LIBRARY) ? remote.URL_LIBRARY.length : 0;
  const annCount = Array.isArray(remote.ANNOUNCEMENTS) ? remote.ANNOUNCEMENTS.length : 0;
  const logsCount = Array.isArray(remote.ACTIVITY_LOG) ? remote.ACTIVITY_LOG.length : 0;
  return usersCount === 0 && urlsCount === 0 && annCount === 0 && logsCount === 0;
}

export function mergeDatabaseForInitialSync(
  localDb: GardenindDatabase,
  remotePartial: Partial<GardenindDatabase>,
  nowIso = new Date().toISOString(),
): {
  db: GardenindDatabase;
  direction: 'pushed_local_to_remote' | 'pulled_remote';
  needsRemoteWrite: boolean;
} {
  if (isRemoteDatabaseEmpty(remotePartial)) {
    const migratedLocal = safeMigrateDatabase(localDb, nowIso).db;
    return {
      db: migratedLocal,
      direction: 'pushed_local_to_remote',
      needsRemoteWrite: true,
    };
  }

  const migratedRemote = safeMigrateDatabase(remotePartial, nowIso);
  return {
    db: migratedRemote.db,
    direction: 'pulled_remote',
    needsRemoteWrite: migratedRemote.addedCategories > 0 || migratedRemote.addedSettings > 0,
  };
}

export function computeEffectiveMemberStatus(user: Pick<UserRecord, 'MEMBERSHIP_STATUS' | 'EXPIRY_DATE'>, nowDate = new Date()): MembershipStatus {
  if (user.MEMBERSHIP_STATUS !== 'ACTIVE') {
    return user.MEMBERSHIP_STATUS;
  }
  if (!user.EXPIRY_DATE || !user.EXPIRY_DATE.trim()) {
    return 'ACTIVE';
  }
  const expiry = new Date(user.EXPIRY_DATE);
  if (Number.isNaN(expiry.getTime())) {
    return 'ACTIVE';
  }
  const endOfExpiryDay = new Date(expiry);
  endOfExpiryDay.setHours(23, 59, 59, 999);
  return nowDate.getTime() > endOfExpiryDay.getTime() ? 'EXPIRED' : 'ACTIVE';
}

export function computeDashboardStats(
  users: UserRecord[],
  urls: UrlLibraryRecord[],
  categories: CategoryRecord[],
  activeAnnouncementsCount = 0,
  nowDate = new Date(),
): DashboardStats {
  const members = users.filter((u) => u.USER_ROLE === 'MEMBER');
  let activeMembers = 0;
  let inactiveMembers = 0;
  let expiredMembers = 0;
  let suspendedMembers = 0;

  for (const m of members) {
    const status = computeEffectiveMemberStatus(m, nowDate);
    if (status === 'ACTIVE') activeMembers += 1;
    else if (status === 'INACTIVE') inactiveMembers += 1;
    else if (status === 'EXPIRED') expiredMembers += 1;
    else if (status === 'SUSPENDED') suspendedMembers += 1;
  }

  return {
    totalMembers: members.length,
    activeMembers,
    inactiveMembers,
    expiredMembers,
    suspendedMembers,
    totalUrls: urls.length,
    activeUrls: urls.filter((u) => u.PUBLICATION_STATUS === 'ACTIVE').length,
    totalCategories: categories.filter((c) => c.STATUS === 'ACTIVE').length,
    activeAnnouncements: activeAnnouncementsCount,
  };
}

export interface UrlFilterOptions {
  search?: string;
  categoryId?: string;
  sortBy?: 'order' | 'newest';
  onlyActive?: boolean;
  categoriesMap?: Record<string, string>;
}

export function filterAndSortUrls(urls: UrlLibraryRecord[], options: UrlFilterOptions = {}): UrlLibraryRecord[] {
  const { search = '', categoryId = 'ALL', sortBy = 'order', onlyActive = true, categoriesMap = {} } = options;
  const query = search.trim().toLowerCase();

  const filtered = urls.filter((item) => {
    if (onlyActive && item.PUBLICATION_STATUS !== 'ACTIVE') {
      return false;
    }
    if (categoryId && categoryId !== 'ALL' && item.CATEGORY_ID !== categoryId) {
      return false;
    }
    if (query) {
      const catName = (categoriesMap[item.CATEGORY_ID] || '').toLowerCase();
      const hay = `${item.TITLE} ${item.SHORT_DESCRIPTION} ${item.FULL_DESCRIPTION} ${catName}`.toLowerCase();
      if (!hay.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (sortBy === 'newest') {
      return new Date(b.CREATED_AT).getTime() - new Date(a.CREATED_AT).getTime();
    }
    if (a.DISPLAY_ORDER !== b.DISPLAY_ORDER) {
      return a.DISPLAY_ORDER - b.DISPLAY_ORDER;
    }
    return new Date(b.CREATED_AT).getTime() - new Date(a.CREATED_AT).getTime();
  });
}

export const LEGACY_COVER_IMAGE_MAP: Record<string, string> = {
  '/src/assets/images/cover_katalog_produk_1796825635486.jpg': '/src/assets/images/cover_katalog_produk_real.jpg',
  '/src/assets/images/cover_racik_pupuk_1796825637803.jpg': '/src/assets/images/cover_racik_pupuk_real.jpg',
  '/src/assets/images/cover_bunga_porang_1796825635772.jpg': '/src/assets/images/cover_porang_real.jpg',
  '/src/assets/images/cover_lombok_sayuran_1796825636848.jpg': '/src/assets/images/cover_lombok_besar_real.jpg',
  '/src/assets/images/hero_gardenind_nursery_1796825637180.jpg': '/src/assets/images/hero_nursery_real.jpg',
};

/**
 * Safe Migration:
 * - Never deletes existing rows or members
 * - Never overwrites existing passwords or user data
 * - Ensures all 6 sheets/collections exist
 * - Adds missing default categories & settings without duplicating IDs/keys
 * - Migrates legacy AI cover image filenames to authentic real photography assets
 */
export function safeMigrateDatabase(existing: Partial<GardenindDatabase>, nowIso = new Date().toISOString()): {
  db: GardenindDatabase;
  addedCategories: number;
  addedSettings: number;
} {
  const db: GardenindDatabase = {
    USERS: Array.isArray(existing.USERS) ? [...existing.USERS] : [],
    URL_LIBRARY: Array.isArray(existing.URL_LIBRARY)
      ? existing.URL_LIBRARY.map((item) => {
          const mappedCover = item.COVER_IMAGE ? LEGACY_COVER_IMAGE_MAP[item.COVER_IMAGE] : undefined;
          return mappedCover ? { ...item, COVER_IMAGE: mappedCover } : item;
        })
      : [],
    CATEGORIES: Array.isArray(existing.CATEGORIES) ? [...existing.CATEGORIES] : [],
    ANNOUNCEMENTS: Array.isArray(existing.ANNOUNCEMENTS) ? [...existing.ANNOUNCEMENTS] : [],
    ACTIVITY_LOG: Array.isArray(existing.ACTIVITY_LOG) ? [...existing.ACTIVITY_LOG] : [],
    SETTINGS: Array.isArray(existing.SETTINGS) ? [...existing.SETTINGS] : [],
  };

  const existingCatIds = new Set(db.CATEGORIES.map((c) => c.CATEGORY_ID));
  let addedCategories = 0;
  for (const cat of DEFAULT_CATEGORIES) {
    if (!existingCatIds.has(cat.CATEGORY_ID)) {
      db.CATEGORIES.push({
        CATEGORY_ID: cat.CATEGORY_ID,
        CATEGORY_NAME: cat.CATEGORY_NAME,
        CATEGORY_DESCRIPTION: cat.CATEGORY_DESCRIPTION,
        ICON: cat.ICON,
        STATUS: 'ACTIVE',
        DISPLAY_ORDER: cat.DISPLAY_ORDER,
        CREATED_AT: nowIso,
      });
      existingCatIds.add(cat.CATEGORY_ID);
      addedCategories += 1;
    }
  }

  const existingSettingKeys = new Set(db.SETTINGS.map((s) => s.SETTING_KEY));
  let addedSettings = 0;
  for (const setting of DEFAULT_SETTINGS) {
    if (!existingSettingKeys.has(setting.SETTING_KEY)) {
      const record: SettingRecord = {
        SETTING_KEY: setting.SETTING_KEY,
        SETTING_VALUE: setting.SETTING_VALUE,
        DESCRIPTION: setting.DESCRIPTION,
        UPDATED_AT: nowIso,
      };
      db.SETTINGS.push(record);
      existingSettingKeys.add(setting.SETTING_KEY);
      addedSettings += 1;
    }
  }

  return { db, addedCategories, addedSettings };
}
