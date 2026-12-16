import fs from 'node:fs';
import path from 'node:path';
import { generateSequentialCode, normalizeAdminId, safeMigrateDatabase } from './gardenindLogic.js';
import { hashPassword, verifyPassword } from './authCrypto.js';
import { getGasConfigStatus, readDbFromGas, writeDbToGas } from './gasBridge.js';
const DATA_DIR = process.env.VERCEL
    ? '/tmp/gardenind-data'
    : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'gardenind-db.json');
const GAS_CACHE_TTL_MS = 8000;
let mutexQueue = Promise.resolve();
let memoryCache = null;
let lastGasSyncAt = 0;
export function withDbLock(task) {
    const next = mutexQueue.then(() => task());
    mutexQueue = next.catch(() => undefined);
    return next;
}
export function sanitizeUser(user) {
    const { PASSWORD_HASH: _h, PASSWORD_SALT: _s, ...publicUser } = user;
    return publicUser;
}
export function getConfiguredAdminDefaults() {
    const envUsername = process.env.ADMIN_DEFAULT_USERNAME?.trim() || process.env.GARDENIND_ADMIN_ID?.trim() || '';
    const envPassword = process.env.ADMIN_DEFAULT_PASSWORD?.trim() || process.env.GARDENIND_ADMIN_PASSCODE?.trim() || '';
    const portalPasscode = process.env.ADMIN_PORTAL_PASSCODE?.trim() || '292802';
    const portalPin = process.env.ADMIN_PORTAL_PIN?.trim() || '292802';
    return {
        username: envUsername || 'admin',
        password: envPassword || 'indahnilasaribatu',
        portalPasscode,
        portalPin,
        hasExplicitEnvAdmin: Boolean(envPassword),
    };
}
export function ensurePrimaryAdminInDb(db) {
    const defaults = getConfiguredAdminDefaults();
    const targetNorm = normalizeAdminId(defaults.username);
    const nowIso = new Date().toISOString();
    const existingPrimary = db.USERS.find((u) => u.USER_ROLE === 'ADMIN' && normalizeAdminId(u.MEMBER_ID) === targetNorm);
    if (existingPrimary) {
        let changed = false;
        if (existingPrimary.MEMBER_ID !== defaults.username) {
            existingPrimary.MEMBER_ID = defaults.username;
            changed = true;
        }
        if (existingPrimary.MEMBERSHIP_STATUS !== 'ACTIVE') {
            existingPrimary.MEMBERSHIP_STATUS = 'ACTIVE';
            changed = true;
        }
        if (existingPrimary.ADMIN_NOTE !== 'Password Admin diperbarui secara manual (v2).' &&
            !verifyPassword(defaults.password, existingPrimary.PASSWORD_HASH, existingPrimary.PASSWORD_SALT)) {
            const { hash, salt } = hashPassword(defaults.password);
            existingPrimary.PASSWORD_HASH = hash;
            existingPrimary.PASSWORD_SALT = salt;
            existingPrimary.ADMIN_NOTE = 'Admin utama Gardenind Member Hub.';
            existingPrimary.UPDATED_AT = nowIso;
            changed = true;
        }
        return changed;
    }
    const { hash, salt } = hashPassword(defaults.password);
    const id = db.USERS.some((u) => u.ID === 'USR-ADMIN-01')
        ? generateSequentialCode(db.USERS.filter((u) => u.USER_ROLE === 'ADMIN').map((u) => u.ID), 'USR-ADMIN-', 2)
        : 'USR-ADMIN-01';
    const adminUser = {
        ID: id,
        MEMBER_ID: defaults.username,
        FULL_NAME: 'Indah Nilasari, S.Pd.',
        PASSWORD_HASH: hash,
        PASSWORD_SALT: salt,
        WHATSAPP: '',
        ADDRESS: 'Garden Flower Indah',
        CITY: 'Batu, Jawa Timur',
        USER_ROLE: 'ADMIN',
        MEMBERSHIP_STATUS: 'ACTIVE',
        JOIN_DATE: nowIso.slice(0, 10),
        EXPIRY_DATE: '',
        ADMIN_NOTE: 'Admin utama Gardenind Member Hub.',
        LAST_LOGIN: '',
        CREATED_AT: nowIso,
        UPDATED_AT: nowIso,
    };
    db.USERS.unshift(adminUser);
    return true;
}
function createInitialSeedData() {
    const now = '2026-12-01T08:00:00.000Z';
    const defaults = getConfiguredAdminDefaults();
    const defaultAdminPass = hashPassword(defaults.password);
    const defaultMemberPass = hashPassword('GardenindMember2026');
    const seededUsers = [
        {
            ID: 'USR-ADMIN-01',
            MEMBER_ID: defaults.username,
            FULL_NAME: 'Indah Nilasari, S.Pd.',
            PASSWORD_HASH: defaultAdminPass.hash,
            PASSWORD_SALT: defaultAdminPass.salt,
            WHATSAPP: '',
            ADDRESS: 'Garden Flower Indah',
            CITY: 'Batu, Jawa Timur',
            USER_ROLE: 'ADMIN',
            MEMBERSHIP_STATUS: 'ACTIVE',
            JOIN_DATE: '2026-01-01',
            EXPIRY_DATE: '',
            ADMIN_NOTE: 'Admin utama Gardenind Member Hub.',
            LAST_LOGIN: '',
            CREATED_AT: now,
            UPDATED_AT: now,
        },
        {
            ID: 'USR-0001',
            MEMBER_ID: 'GDI-2026-0001',
            FULL_NAME: 'Budi Santoso',
            PASSWORD_HASH: defaultMemberPass.hash,
            PASSWORD_SALT: defaultMemberPass.salt,
            WHATSAPP: '081234567801',
            ADDRESS: 'Jl. Raya Batu No. 18',
            CITY: 'Batu, Jawa Timur',
            USER_ROLE: 'MEMBER',
            MEMBERSHIP_STATUS: 'ACTIVE',
            JOIN_DATE: '2026-02-14',
            EXPIRY_DATE: '',
            ADMIN_NOTE: 'Pelanggan rutin pupuk racik bunga hias & aglonema.',
            LAST_LOGIN: '',
            CREATED_AT: '2026-02-14T08:00:00.000Z',
            UPDATED_AT: now,
        },
        {
            ID: 'USR-0002',
            MEMBER_ID: 'GDI-2026-0002',
            FULL_NAME: 'Rina Kusuma',
            PASSWORD_HASH: defaultMemberPass.hash,
            PASSWORD_SALT: defaultMemberPass.salt,
            WHATSAPP: '081355667702',
            ADDRESS: 'Dusun Krajan RT 03',
            CITY: 'Madiun, Jawa Timur',
            USER_ROLE: 'MEMBER',
            MEMBERSHIP_STATUS: 'ACTIVE',
            JOIN_DATE: '2026-04-02',
            EXPIRY_DATE: '2027-04-02',
            ADMIN_NOTE: 'Petani porang & pendampingan nutrisi umbi.',
            LAST_LOGIN: '',
            CREATED_AT: '2026-04-02T08:00:00.000Z',
            UPDATED_AT: now,
        },
        {
            ID: 'USR-0003',
            MEMBER_ID: 'GDI-2026-0003',
            FULL_NAME: 'Hendra Wijaya',
            PASSWORD_HASH: defaultMemberPass.hash,
            PASSWORD_SALT: defaultMemberPass.salt,
            WHATSAPP: '085299887703',
            ADDRESS: 'Jl. Agro Makmur No. 7',
            CITY: 'Blitar, Jawa Timur',
            USER_ROLE: 'MEMBER',
            MEMBERSHIP_STATUS: 'INACTIVE',
            JOIN_DATE: '2026-05-20',
            EXPIRY_DATE: '',
            ADMIN_NOTE: 'Budidaya lombok besar & sayuran dataran rendah.',
            LAST_LOGIN: '',
            CREATED_AT: '2026-05-20T08:00:00.000Z',
            UPDATED_AT: now,
        },
    ];
    return {
        USERS: seededUsers,
        URL_LIBRARY: [
            {
                URL_ID: 'URL-001',
                TITLE: 'KATALOG PRODUK GARDENIND',
                CATEGORY_ID: 'CAT-001',
                SHORT_DESCRIPTION: 'Temukan berbagai informasi produk pupuk, nutrisi makro-mikro, dan kebutuhan perawatan tanaman Gardenind.',
                FULL_DESCRIPTION: 'Katalog lengkap penyediaan pupuk tunggal, majemuk, organik, dan media tanam pilihan dari Garden Flower Indah (Gardenind). Dilengkapi informasi kemasan, manfaat, serta rekomendasi penggunaan untuk bunga hias dan tanaman produktif.',
                DESTINATION_URL: 'https://gardenind.example.com/katalog-produk',
                PREVIEW_URL: '',
                COVER_IMAGE: '/src/assets/images/cover_katalog_produk_real.jpg',
                ICON: 'Package',
                PUBLICATION_STATUS: 'ACTIVE',
                DISPLAY_ORDER: 1,
                CREATED_AT: '2026-12-01T08:00:00.000Z',
                UPDATED_AT: now,
            },
            {
                URL_ID: 'URL-002',
                TITLE: 'FORMULIR PEMESANAN & RACIK PUPUK',
                CATEGORY_ID: 'CAT-010',
                SHORT_DESCRIPTION: 'Sampaikan kebutuhan pupuk, jasa racik pupuk sesuai keluhan tanaman, dan pembibitan melalui formulir pemesanan.',
                FULL_DESCRIPTION: 'Formulir resmi pelanggan Gardenind untuk memesan racikan pupuk khusus berdasarkan fase pertumbuhan maupun permasalahan tanaman (daun menguning, rontok bunga, akar lemah), serta pemesanan bibit siap tanam.',
                DESTINATION_URL: 'https://gardenind.example.com/formulir-pemesanan',
                PREVIEW_URL: '',
                COVER_IMAGE: '/src/assets/images/cover_racik_pupuk_real.jpg',
                ICON: 'ClipboardList',
                PUBLICATION_STATUS: 'ACTIVE',
                DISPLAY_ORDER: 2,
                CREATED_AT: '2026-12-02T08:00:00.000Z',
                UPDATED_AT: now,
            },
            {
                URL_ID: 'URL-003',
                TITLE: 'PANDUAN NUTRISI BUNGA HIAS & PORANG',
                CATEGORY_ID: 'CAT-007',
                SHORT_DESCRIPTION: 'Jadwal pemupukan bertahap untuk pembesaran umbi porang dan perangsangan bunga hias premium.',
                FULL_DESCRIPTION: 'Panduan teknis aplikasi pupuk dasar, susulan vegetatif, hingga fase generatif/pembentukan umbi porang serta perawatan bunga hias agar warna daun cerah dan pembungaan serempak.',
                DESTINATION_URL: 'https://gardenind.example.com/panduan-porang-bunga',
                PREVIEW_URL: '',
                COVER_IMAGE: '/src/assets/images/cover_porang_real.jpg',
                ICON: 'Leaf',
                PUBLICATION_STATUS: 'ACTIVE',
                DISPLAY_ORDER: 3,
                CREATED_AT: '2026-12-03T08:00:00.000Z',
                UPDATED_AT: now,
            },
            {
                URL_ID: 'URL-004',
                TITLE: 'PERAWATAN KHUSUS LOMBOK BESAR & SAYURAN',
                CATEGORY_ID: 'CAT-009',
                SHORT_DESCRIPTION: 'Strategi pemupukan berimbang dan pencegahan keriting daun untuk lombok besar serta sayuran daun.',
                FULL_DESCRIPTION: 'Referensi lapangan khusus petani dan pekebun lombok besar serta sayuran. Membahas keseimbangan kalsium-kalium untuk mencegah busuk buah dan menjaga produktivitas panen jangka panjang.',
                DESTINATION_URL: 'https://gardenind.example.com/spesialis-lombok-sayuran',
                PREVIEW_URL: '',
                COVER_IMAGE: '/src/assets/images/cover_lombok_besar_real.jpg',
                ICON: 'Flame',
                PUBLICATION_STATUS: 'ACTIVE',
                DISPLAY_ORDER: 4,
                CREATED_AT: '2026-12-04T08:00:00.000Z',
                UPDATED_AT: now,
            },
            {
                URL_ID: 'URL-005',
                TITLE: 'JADWAL KONSULTASI PEMBIBITAN MUSIM TANAM',
                CATEGORY_ID: 'CAT-005',
                SHORT_DESCRIPTION: 'Draft internal jadwal layanan pembibitan dan pendampingan lahan kuartal mendatang.',
                FULL_DESCRIPTION: 'Dokumen internal pengelola untuk penjadwalan pesanan jasa pembibitan musim tanam baru.',
                DESTINATION_URL: 'https://gardenind.example.com/jadwal-pembibitan',
                PREVIEW_URL: '',
                COVER_IMAGE: '/src/assets/images/hero_nursery_real.jpg',
                ICON: 'Sprout',
                PUBLICATION_STATUS: 'DRAFT',
                DISPLAY_ORDER: 5,
                CREATED_AT: '2026-12-05T08:00:00.000Z',
                UPDATED_AT: now,
            },
        ],
        ANNOUNCEMENTS: [
            {
                ANNOUNCEMENT_ID: 'ANN-001',
                TITLE: 'Selamat Datang di Portal Gardenind Member Hub',
                CONTENT: 'Terima kasih telah menjadi pelanggan setia Garden Flower Indah (Gardenind). Gunakan Perpustakaan URL di portal ini untuk mengakses katalog pupuk, panduan perawatan bunga hias, porang, sayuran, lombok besar, serta formulir racik pupuk khusus.',
                PUBLICATION_DATE: '2026-12-01',
                STATUS: 'ACTIVE',
                CREATED_AT: now,
                UPDATED_AT: now,
            },
            {
                ANNOUNCEMENT_ID: 'ANN-002',
                TITLE: 'Layanan Konsultasi Racik Pupuk Musim Hujan Dibuka',
                CONTENT: 'Memasuki musim hujan, tersedia formula racikan khusus untuk mencegah busuk akar pada bunga hias dan memaksimalkan ketahanan tanaman lombok besar serta porang. Hubungi Indah Nilasari, S.Pd. atau Agus Supaat, S.Pd. melalui tautan Formulir Pemesanan.',
                PUBLICATION_DATE: '2026-12-06',
                STATUS: 'ACTIVE',
                CREATED_AT: '2026-12-06T08:00:00.000Z',
                UPDATED_AT: '2026-12-06T08:00:00.000Z',
            },
        ],
        ACTIVITY_LOG: [
            {
                LOG_ID: 'LOG-0001',
                USER_ID: 'SYSTEM',
                MEMBER_ID: 'SYSTEM',
                ACTIVITY_TYPE: 'DATABASE_INIT',
                ACTIVITY_DETAIL: 'Inisialisasi awal 6 tabel database dan 13 kategori default Gardenind.',
                TARGET_ID: 'SETTINGS',
                TIMESTAMP: now,
            },
        ],
    };
}
function readLocalFile() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
        const seeded = safeMigrateDatabase(createInitialSeedData(), new Date().toISOString()).db;
        ensurePrimaryAdminInDb(seeded);
        writeLocalFile(seeded);
        return seeded;
    }
    try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        const { db } = safeMigrateDatabase(parsed, new Date().toISOString());
        if (ensurePrimaryAdminInDb(db)) {
            writeLocalFile(db);
        }
        return db;
    }
    catch {
        const seeded = safeMigrateDatabase(createInitialSeedData(), new Date().toISOString()).db;
        ensurePrimaryAdminInDb(seeded);
        writeLocalFile(seeded);
        return seeded;
    }
}
function writeLocalFile(db) {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const uniqueSuffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
    const tempFile = `${DB_FILE}.${uniqueSuffix}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tempFile, DB_FILE);
}
export function readDatabase() {
    if (memoryCache)
        return memoryCache;
    const local = readLocalFile();
    memoryCache = local;
    return local;
}
export function writeDatabase(db) {
    memoryCache = db;
    writeLocalFile(db);
}
export async function loadDatabase(forceRemote = false) {
    const gasStatus = getGasConfigStatus();
    if (!gasStatus.configured) {
        const local = readLocalFile();
        memoryCache = local;
        return local;
    }
    const cacheFresh = memoryCache && !forceRemote && Date.now() - lastGasSyncAt < GAS_CACHE_TTL_MS;
    if (cacheFresh && memoryCache) {
        return memoryCache;
    }
    try {
        const remote = await readDbFromGas();
        const isEmptyRemote = (!remote.USERS || remote.USERS.length === 0) &&
            (!remote.URL_LIBRARY || remote.URL_LIBRARY.length === 0);
        if (isEmptyRemote) {
            const seeded = safeMigrateDatabase(createInitialSeedData(), new Date().toISOString()).db;
            ensurePrimaryAdminInDb(seeded);
            try {
                await writeDbToGas(seeded);
            }
            catch (err) {
                console.warn('GAS initial seed write warning:', err instanceof Error ? err.message : err);
            }
            memoryCache = seeded;
            lastGasSyncAt = Date.now();
            writeLocalFile(seeded);
            return seeded;
        }
        const migrated = safeMigrateDatabase(remote, new Date().toISOString()).db;
        const addedPrimaryAdmin = ensurePrimaryAdminInDb(migrated);
        if (addedPrimaryAdmin) {
            try {
                await writeDbToGas(migrated);
            }
            catch (err) {
                console.warn('GAS primary admin seed warning:', err instanceof Error ? err.message : err);
            }
        }
        memoryCache = migrated;
        lastGasSyncAt = Date.now();
        writeLocalFile(migrated);
        return migrated;
    }
    catch (err) {
        console.warn('Google Apps Script read fallback ke cache lokal:', err instanceof Error ? err.message : err);
        const local = readLocalFile();
        memoryCache = local;
        return local;
    }
}
export async function saveDatabase(db) {
    memoryCache = db;
    writeLocalFile(db);
    const gasStatus = getGasConfigStatus();
    if (gasStatus.configured) {
        await writeDbToGas(db);
        lastGasSyncAt = Date.now();
    }
}
