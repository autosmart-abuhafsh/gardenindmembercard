import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  hashPassword,
  signMfaToken,
  signSessionToken,
  timingSafeEqualStrings,
  verifyMfaToken,
  verifyPassword,
  verifySessionToken,
} from './lib/authCrypto.js';
import {
  getConfiguredAdminDefaults,
  getLastSyncInfo,
  loadDatabase,
  sanitizeUser,
  saveDatabase,
  syncDatabaseWithGas,
  withDbLock,
} from './lib/dbStore.js';
import {
  getEffectiveGasCredentials,
  getGasConfigStatus,
  pingGasServer,
  saveGasRuntimeConfig,
} from './lib/gasBridge.js';
import {
  canDeactivateOrDeleteAdmin,
  computeDashboardStats,
  computeEffectiveMemberStatus,
  filterAndSortUrls,
  generateNextMemberId,
  generateSequentialCode,
  isValidAdminId,
  isValidCoverAssetOrUrl,
  isValidHttpUrl,
  normalizeAdminId,
  safeMigrateDatabase,
  validateGasExecUrl,
  validateMfaInputFormat,
} from './lib/gardenindLogic.js';
import type {
  ActivityLogRecord,
  AnnouncementRecord,
  CategoryRecord,
  GardenindDatabase,
  MembershipStatus,
  PublicationStatus,
  UrlLibraryRecord,
  UserRecord,
} from './types/gardenind.js';

const revokedTokens = new Set<string>();
const failedLoginMap = new Map<string, { count: number; lockedUntil: number }>();

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

interface AuthedRequest extends Request {
  authUser?: UserRecord;
  authToken?: string;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(key: string): { allowed: boolean; minutesLeft?: number } {
  const entry = failedLoginMap.get(key);
  if (!entry) return { allowed: true };
  if (Date.now() < entry.lockedUntil) {
    const minutesLeft = Math.max(1, Math.ceil((entry.lockedUntil - Date.now()) / 60000));
    return { allowed: false, minutesLeft };
  }
  if (entry.lockedUntil > 0 && Date.now() >= entry.lockedUntil) {
    failedLoginMap.delete(key);
  }
  return { allowed: true };
}

function recordFailedAttempt(key: string): number {
  const current = failedLoginMap.get(key) || { count: 0, lockedUntil: 0 };
  const nextCount = current.count + 1;
  const lockedUntil = nextCount >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
  failedLoginMap.set(key, { count: nextCount, lockedUntil });
  return Math.max(0, MAX_LOGIN_ATTEMPTS - nextCount);
}

function clearFailedAttempts(key: string): void {
  failedLoginMap.delete(key);
}

function getSessionDurationMs(db: GardenindDatabase): number {
  const setting = db.SETTINGS.find((s) => s.SETTING_KEY === 'SESSION_EXPIRY_HOURS');
  const hours = Number.parseFloat(setting?.SETTING_VALUE || '24');
  const validHours = Number.isFinite(hours) && hours >= 1 && hours <= 720 ? hours : 24;
  return validHours * 60 * 60 * 1000;
}

function appendActivityLog(
  db: GardenindDatabase,
  user: Pick<UserRecord, 'ID' | 'MEMBER_ID'>,
  activityType: string,
  activityDetail: string,
  targetId = '',
): void {
  const logId = generateSequentialCode(
    db.ACTIVITY_LOG.map((l) => l.LOG_ID),
    'LOG-',
    4,
  );
  const entry: ActivityLogRecord = {
    LOG_ID: logId,
    USER_ID: user.ID,
    MEMBER_ID: user.MEMBER_ID,
    ACTIVITY_TYPE: activityType,
    ACTIVITY_DETAIL: activityDetail,
    TARGET_ID: targetId,
    TIMESTAMP: new Date().toISOString(),
  };
  db.ACTIVITY_LOG.unshift(entry);
  if (db.ACTIVITY_LOG.length > 500) {
    db.ACTIVITY_LOG = db.ACTIVITY_LOG.slice(0, 500);
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token || revokedTokens.has(token)) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
      return;
    }

    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesi login telah kedaluwarsa. Silakan login kembali.' });
      return;
    }

    const db = await loadDatabase();
    let user = db.USERS.find((u) => u.ID === payload.uid);

    const defaults = getConfiguredAdminDefaults();
    if (!user && payload.uid === 'ENV-ADMIN' && payload.role === 'ADMIN') {
      user = {
        ID: 'ENV-ADMIN',
        MEMBER_ID: defaults.username,
        FULL_NAME: 'Indah Nilasari, S.Pd.',
        PASSWORD_HASH: '',
        PASSWORD_SALT: '',
        WHATSAPP: '',
        ADDRESS: 'Garden Flower Indah',
        CITY: 'Batu, Jawa Timur',
        USER_ROLE: 'ADMIN',
        MEMBERSHIP_STATUS: 'ACTIVE',
        JOIN_DATE: '2026-01-01',
        EXPIRY_DATE: '',
        ADMIN_NOTE: 'Admin utama Gardenind.',
        LAST_LOGIN: new Date().toISOString(),
        CREATED_AT: '2026-01-01T00:00:00.000Z',
        UPDATED_AT: new Date().toISOString(),
      };
    }

    if (!user) {
      res.status(401).json({ error: 'Akun tidak ditemukan atau telah dihapus.' });
      return;
    }

    if (user.USER_ROLE === 'MEMBER') {
      const effective = computeEffectiveMemberStatus(user);
      if (effective !== 'ACTIVE') {
        res.status(403).json({
          error: `Status keanggotaan Anda (${effective}). Hubungi Admin Gardenind untuk aktivasi.`,
        });
        return;
      }
    } else if (user.MEMBERSHIP_STATUS !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun Admin tidak aktif.' });
      return;
    }

    req.authUser = user;
    req.authToken = token;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Gagal memverifikasi sesi login.' });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.USER_ROLE !== 'ADMIN') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus untuk Admin Gardenind.' });
    return;
  }
  next();
}

function requireMember(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.USER_ROLE !== 'MEMBER') {
    res.status(403).json({ error: 'Akses khusus halaman Member.' });
    return;
  }
  next();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // ---------- PUBLIC INFO & AUTH ROUTES ----------

  app.get('/api/health', (_req, res) => {
    const gas = getGasConfigStatus();
    res.json({
      ok: true,
      storageMode: gas.configured ? 'google-apps-script' : process.env.VERCEL ? 'vercel-tmp' : 'local-json',
      deploymentId: process.env.VERCEL_DEPLOYMENT_ID || 'local',
    });
  });

  app.get('/api/public/info', async (_req, res) => {
    try {
      const db = await loadDatabase();
      const settingsMap: Record<string, string> = {};
      for (const s of db.SETTINGS) {
        settingsMap[s.SETTING_KEY] = s.SETTING_VALUE;
      }
      res.json({
        businessName: settingsMap.BUSINESS_NAME || 'Gardenind — Garden Flower Indah',
        tagline: settingsMap.BUSINESS_TAGLINE || 'Your Trusted Gardening Partner.',
        ownerNames: settingsMap.OWNER_NAMES || 'Indah Nilasari, S.Pd. & Agus Supaat, S.Pd.',
        whatsappContact: settingsMap.WHATSAPP_CONTACT || '',
      });
    } catch (err) {
      console.error('Public info error:', err);
      res.status(500).json({ error: 'Gagal memuat informasi portal.' });
    }
  });

  app.get('/api/auth/admin/status', async (_req, res) => {
    try {
      const defaults = getConfiguredAdminDefaults();
      res.json({
        configuredViaEnv: defaults.hasExplicitEnvAdmin,
        needsInitialSetup: false,
        mfaRequired: true,
      });
    } catch (err) {
      console.error('Admin status error:', err);
      res.status(500).json({ error: 'Gagal memeriksa status Admin.' });
    }
  });

  app.post('/api/auth/admin/mfa-verify', async (req, res) => {
    try {
      const portalPasscode = String(req.body?.portalPasscode || '').trim();
      const portalPin = String(req.body?.portalPin || '').trim();

      const formatCheck = validateMfaInputFormat(portalPasscode, portalPin);
      if (!formatCheck.valid) {
        res.status(400).json({ error: formatCheck.error || 'Password MFA dan Kode PIN wajib diisi.' });
        return;
      }

      const rateKey = `mfa:${getClientIp(req)}`;
      const rate = checkRateLimit(rateKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Terlalu banyak percobaan MFA gagal. Coba lagi dalam ${rate.minutesLeft} menit.`,
        });
        return;
      }

      const defaults = getConfiguredAdminDefaults();
      const passcodeOk = timingSafeEqualStrings(portalPasscode, defaults.portalPasscode);
      const pinOk = timingSafeEqualStrings(portalPin, defaults.portalPin);

      if (!passcodeOk || !pinOk) {
        const remaining = recordFailedAttempt(rateKey);
        const suffix =
          remaining > 0 ? ` (Sisa percobaan: ${remaining})` : ' (Akses MFA dikunci sementara 15 menit)';
        res.status(401).json({ error: `Password MFA atau Kode PIN tidak sesuai.${suffix}` });
        return;
      }

      clearFailedAttempts(rateKey);
      const issued = signMfaToken();
      res.json({
        ok: true,
        mfaToken: issued.token,
        expiresAt: issued.expiresAt,
        gasStatus: getGasConfigStatus(),
      });
    } catch (err) {
      console.error('Admin MFA verify error:', err);
      res.status(500).json({ error: 'Gagal memverifikasi MFA Security.' });
    }
  });

  app.post('/api/auth/admin/mfa-connect-gas', async (req, res) => {
    try {
      const mfaToken = String(req.body?.mfaToken || '').trim();
      if (!verifyMfaToken(mfaToken)) {
        res.status(403).json({
          error: 'Verifikasi MFA Security diperlukan atau telah kedaluwarsa. Masukkan ulang Password MFA dan Kode PIN.',
          mfaRequired: true,
        });
        return;
      }

      const rawUrl = String(req.body?.gasWebAppUrl || '').trim();
      const urlCheck = validateGasExecUrl(rawUrl);
      if (!urlCheck.valid) {
        res.status(400).json({ error: urlCheck.error || 'URL Web App Apps Script (/exec) tidak valid.' });
        return;
      }

      const rateKey = `mfa-gas:${getClientIp(req)}`;
      const rate = checkRateLimit(rateKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Terlalu banyak percobaan koneksi gagal. Coba lagi dalam ${rate.minutesLeft} menit.`,
        });
        return;
      }

      const pingResult = await pingGasServer({ webAppUrl: urlCheck.normalizedUrl });
      const updatedStatus = saveGasRuntimeConfig({ webAppUrl: urlCheck.normalizedUrl });
      const syncRes = await withDbLock(async () => syncDatabaseWithGas());
      clearFailedAttempts(rateKey);

      res.json({
        ok: true,
        connected: true,
        gasStatus: updatedStatus,
        syncInfo: getLastSyncInfo(),
        direction: syncRes.direction,
        totalUsers: syncRes.db.USERS.length,
        totalLogs: syncRes.db.ACTIVITY_LOG.length,
        spreadsheetId: pingResult.spreadsheetId || syncRes.spreadsheetId || '',
        spreadsheetUrl: pingResult.spreadsheetUrl || syncRes.spreadsheetUrl || '',
        timestamp: pingResult.timestamp || syncRes.syncedAt || new Date().toISOString(),
      });
    } catch (err) {
      const rateKey = `mfa-gas:${getClientIp(req)}`;
      recordFailedAttempt(rateKey);
      res.status(502).json({
        error:
          err instanceof Error
            ? `Koneksi Apps Script gagal: ${err.message}`
            : 'Gagal menghubungkan ke URL Apps Script (/exec).',
      });
    }
  });

  app.post('/api/auth/admin/setup', async (_req, res) => {
    res.status(409).json({ error: 'Akun Admin utama sudah ditetapkan.' });
  });

  app.post('/api/auth/admin/login', async (req, res) => {
    try {
      const mfaToken = String(req.body?.mfaToken || '').trim();
      if (!verifyMfaToken(mfaToken)) {
        res.status(403).json({
          error: 'Verifikasi MFA Security diperlukan atau telah kedaluwarsa. Masukkan ulang Password MFA dan Kode PIN.',
          mfaRequired: true,
        });
        return;
      }

      const adminIdRaw = String(req.body?.adminId || '').trim();
      const adminIdNorm = normalizeAdminId(adminIdRaw);
      const password = String(req.body?.password || '');
      const gasWebAppUrlInput = String(req.body?.gasWebAppUrl || '').trim();

      if (!adminIdNorm || !password) {
        res.status(400).json({ error: 'ID Admin dan Password wajib diisi.' });
        return;
      }

      let gasSyncConnected = getGasConfigStatus().configured;
      if (gasWebAppUrlInput) {
        const urlCheck = validateGasExecUrl(gasWebAppUrlInput);
        if (!urlCheck.valid) {
          res.status(400).json({ error: urlCheck.error || 'URL Apps Script (/exec) tidak valid.' });
          return;
        }
        try {
          await pingGasServer({ webAppUrl: urlCheck.normalizedUrl });
          saveGasRuntimeConfig({ webAppUrl: urlCheck.normalizedUrl });
          await withDbLock(async () => {
            await syncDatabaseWithGas();
          });
          gasSyncConnected = true;
        } catch (gasErr) {
          res.status(400).json({
            error:
              gasErr instanceof Error
                ? `Koneksi Apps Script gagal: ${gasErr.message}`
                : 'Gagal terhubung ke URL Apps Script (/exec).',
          });
          return;
        }
      }

      const rateKey = `admin:${getClientIp(req)}:${adminIdNorm}`;
      const rate = checkRateLimit(rateKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rate.minutesLeft} menit.`,
        });
        return;
      }

      const defaults = getConfiguredAdminDefaults();
      const defaultUsernameNorm = normalizeAdminId(defaults.username);

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();

        if (defaults.hasExplicitEnvAdmin && adminIdNorm === defaultUsernameNorm) {
          if (timingSafeEqualStrings(password, defaults.password)) {
            const envUser: UserRecord = {
              ID: 'ENV-ADMIN',
              MEMBER_ID: defaults.username,
              FULL_NAME: 'Indah Nilasari, S.Pd.',
              PASSWORD_HASH: '',
              PASSWORD_SALT: '',
              WHATSAPP: '',
              ADDRESS: 'Garden Flower Indah',
              CITY: 'Batu, Jawa Timur',
              USER_ROLE: 'ADMIN',
              MEMBERSHIP_STATUS: 'ACTIVE',
              JOIN_DATE: '2026-01-01',
              EXPIRY_DATE: '',
              ADMIN_NOTE: 'Admin Environment',
              LAST_LOGIN: nowIso,
              CREATED_AT: '2026-01-01T00:00:00.000Z',
              UPDATED_AT: nowIso,
            };
            appendActivityLog(
              db,
              envUser,
              'LOGIN_ADMIN',
              gasWebAppUrlInput
                ? `Login Admin & sinkronisasi Apps Script berhasil (${defaults.username}).`
                : `Login Admin berhasil (${defaults.username}).`,
              envUser.ID,
            );
            try {
              await saveDatabase(db);
            } catch (syncErr) {
              console.warn('Non-blocking login log sync warning:', syncErr);
            }
            const exp = Date.now() + getSessionDurationMs(db);
            return {
              ok: true as const,
              token: signSessionToken({ uid: envUser.ID, memberId: envUser.MEMBER_ID, role: 'ADMIN', exp }),
              user: sanitizeUser(envUser),
              expiresAt: new Date(exp).toISOString(),
            };
          }
          return { ok: false as const, reason: 'ID Admin atau Password salah.' };
        }

        let adminUser = db.USERS.find(
          (u) => u.USER_ROLE === 'ADMIN' && normalizeAdminId(u.MEMBER_ID) === adminIdNorm,
        );

        // Ensure default primary admin ('admin' / 'indahnilasaribatu') works consistently
        // across fresh or legacy databases unless its password was manually changed via Settings.
        if (adminIdNorm === defaultUsernameNorm && timingSafeEqualStrings(password, defaults.password)) {
          if (!adminUser) {
            const { hash, salt } = hashPassword(defaults.password);
            const id = db.USERS.some((u) => u.ID === 'USR-ADMIN-01')
              ? generateSequentialCode(
                  db.USERS.filter((u) => u.USER_ROLE === 'ADMIN').map((u) => u.ID),
                  'USR-ADMIN-',
                  2,
                )
              : 'USR-ADMIN-01';
            adminUser = {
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
              LAST_LOGIN: nowIso,
              CREATED_AT: nowIso,
              UPDATED_AT: nowIso,
            };
            db.USERS.unshift(adminUser);
          } else if (
            !verifyPassword(password, adminUser.PASSWORD_HASH, adminUser.PASSWORD_SALT) &&
            adminUser.ADMIN_NOTE !== 'Password Admin diperbarui secara manual (v2).'
          ) {
            const { hash, salt } = hashPassword(defaults.password);
            adminUser.MEMBER_ID = defaults.username;
            adminUser.PASSWORD_HASH = hash;
            adminUser.PASSWORD_SALT = salt;
            adminUser.MEMBERSHIP_STATUS = 'ACTIVE';
          }
        }

        if (!adminUser) {
          return { ok: false as const, reason: 'ID Admin atau Password salah.' };
        }
        if (adminUser.MEMBERSHIP_STATUS !== 'ACTIVE') {
          return { ok: false as const, reason: 'Akun Admin sedang dinonaktifkan.' };
        }
        if (!verifyPassword(password, adminUser.PASSWORD_HASH, adminUser.PASSWORD_SALT)) {
          return { ok: false as const, reason: 'ID Admin atau Password salah.' };
        }

        adminUser.LAST_LOGIN = nowIso;
        adminUser.UPDATED_AT = nowIso;
        appendActivityLog(
          db,
          adminUser,
          'LOGIN_ADMIN',
          gasWebAppUrlInput
            ? `Login Admin & sinkronisasi Apps Script berhasil (${adminUser.MEMBER_ID}).`
            : `Login Admin berhasil (${adminUser.MEMBER_ID}).`,
          adminUser.ID,
        );
        try {
          await saveDatabase(db);
        } catch (syncErr) {
          console.warn('Non-blocking login log sync warning:', syncErr);
        }

        const exp = Date.now() + getSessionDurationMs(db);
        return {
          ok: true as const,
          token: signSessionToken({ uid: adminUser.ID, memberId: adminUser.MEMBER_ID, role: 'ADMIN', exp }),
          user: sanitizeUser(adminUser),
          expiresAt: new Date(exp).toISOString(),
        };
      });

      if (!result.ok) {
        const remaining = recordFailedAttempt(rateKey);
        const suffix = remaining > 0 ? ` (Sisa percobaan: ${remaining})` : ' (Akun dikunci sementara 15 menit)';
        res.status(401).json({ error: `${result.reason}${suffix}` });
        return;
      }

      clearFailedAttempts(rateKey);
      res.json({
        token: result.token,
        user: result.user,
        expiresAt: result.expiresAt,
        gasSync: {
          connected: gasSyncConnected,
          syncInfo: getLastSyncInfo(),
        },
      });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memproses login Admin.' });
    }
  });

  app.post('/api/auth/member/login', async (req, res) => {
    try {
      const memberId = String(req.body?.memberId || '').trim().toUpperCase();
      const password = String(req.body?.password || '');

      if (!memberId || !password) {
        res.status(400).json({ error: 'ID Member dan Password wajib diisi.' });
        return;
      }

      const rateKey = `member:${getClientIp(req)}:${memberId}`;
      const rate = checkRateLimit(rateKey);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rate.minutesLeft} menit.`,
        });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find(
          (u) => u.USER_ROLE === 'MEMBER' && u.MEMBER_ID.toUpperCase() === memberId,
        );

        if (!member || !verifyPassword(password, member.PASSWORD_HASH, member.PASSWORD_SALT)) {
          return { ok: false as const, status: 401, reason: 'ID Member atau Password tidak sesuai.' };
        }

        const effectiveStatus = computeEffectiveMemberStatus(member);
        if (effectiveStatus !== 'ACTIVE') {
          if (effectiveStatus === 'EXPIRED' && member.MEMBERSHIP_STATUS === 'ACTIVE') {
            member.MEMBERSHIP_STATUS = 'EXPIRED';
            member.UPDATED_AT = new Date().toISOString();
            await saveDatabase(db);
          }
          const statusMsgMap: Record<MembershipStatus, string> = {
            ACTIVE: '',
            INACTIVE: 'Akun keanggotaan Anda sedang NONAKTIF. Silakan hubungi Admin Gardenind.',
            EXPIRED: 'Masa berlaku keanggotaan Anda telah KEDALUWARSA. Silakan hubungi Admin Gardenind untuk perpanjangan.',
            SUSPENDED: 'Akun keanggotaan Anda sedang DITANGGUHKAN. Silakan hubungi Admin Gardenind.',
          };
          return { ok: false as const, status: 403, reason: statusMsgMap[effectiveStatus] };
        }

        const nowIso = new Date().toISOString();
        member.LAST_LOGIN = nowIso;
        member.UPDATED_AT = nowIso;
        appendActivityLog(db, member, 'LOGIN_MEMBER', `Member ${member.FULL_NAME} masuk ke portal.`, member.ID);
        try {
          await saveDatabase(db);
        } catch (syncErr) {
          console.warn('Non-blocking member login log sync warning:', syncErr);
        }

        const exp = Date.now() + getSessionDurationMs(db);
        return {
          ok: true as const,
          token: signSessionToken({ uid: member.ID, memberId: member.MEMBER_ID, role: 'MEMBER', exp }),
          user: sanitizeUser(member),
          expiresAt: new Date(exp).toISOString(),
        };
      });

      if (!result.ok) {
        if (result.status === 401) {
          const remaining = recordFailedAttempt(rateKey);
          const suffix = remaining > 0 ? ` (Sisa percobaan: ${remaining})` : ' (Dibatasi sementara 15 menit)';
          res.status(401).json({ error: `${result.reason}${suffix}` });
        } else {
          res.status(result.status).json({ error: result.reason });
        }
        return;
      }

      clearFailedAttempts(rateKey);
      res.json({ token: result.token, user: result.user, expiresAt: result.expiresAt });
    } catch (err) {
      console.error('Member login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memproses login Member.' });
    }
  });

  app.get('/api/auth/session', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
    if (req.authToken) {
      revokedTokens.add(req.authToken);
    }
    try {
      await withDbLock(async () => {
        const db = await loadDatabase(true);
        if (req.authUser) {
          appendActivityLog(db, req.authUser, 'LOGOUT', `${req.authUser.USER_ROLE} keluar dari portal.`, req.authUser.ID);
          await saveDatabase(db);
        }
      });
    } catch (syncErr) {
      console.warn('Non-blocking logout log sync warning:', syncErr);
    }
    res.json({ ok: true });
  });

  // ---------- MEMBER ROUTES ----------

  app.get('/api/member/dashboard', requireAuth, requireMember, async (req: AuthedRequest, res) => {
    try {
      const db = await loadDatabase();
      const activeUrls = filterAndSortUrls(db.URL_LIBRARY, { onlyActive: true, sortBy: 'order' });
      const activeCategories = db.CATEGORIES.filter((c) => c.STATUS === 'ACTIVE').sort(
        (a, b) => a.DISPLAY_ORDER - b.DISPLAY_ORDER,
      );
      const activeAnnouncements = db.ANNOUNCEMENTS.filter((a) => a.STATUS === 'ACTIVE').sort(
        (a, b) => new Date(b.PUBLICATION_DATE).getTime() - new Date(a.PUBLICATION_DATE).getTime(),
      );

      res.json({
        member: sanitizeUser(req.authUser!),
        summary: {
          totalActiveUrls: activeUrls.length,
          totalActiveCategories: activeCategories.length,
          totalAnnouncements: activeAnnouncements.length,
        },
        categories: activeCategories,
        urls: activeUrls,
        announcements: activeAnnouncements,
      });
    } catch (err) {
      console.error('Member dashboard error:', err);
      res.status(500).json({ error: 'Gagal memuat data portal member.' });
    }
  });

  app.post('/api/member/change-password', requireAuth, requireMember, async (req: AuthedRequest, res) => {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');

      if (!currentPassword || !newPassword) {
        res.status(400).json({ error: 'Password saat ini dan password baru wajib diisi.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === req.authUser!.ID && u.USER_ROLE === 'MEMBER');
        if (!member) {
          return { ok: false as const, status: 404, error: 'Data member tidak ditemukan.' };
        }
        if (!verifyPassword(currentPassword, member.PASSWORD_HASH, member.PASSWORD_SALT)) {
          return { ok: false as const, status: 400, error: 'Password saat ini tidak sesuai.' };
        }
        const { hash, salt } = hashPassword(newPassword);
        member.PASSWORD_HASH = hash;
        member.PASSWORD_SALT = salt;
        member.UPDATED_AT = new Date().toISOString();
        appendActivityLog(db, member, 'CHANGE_PASSWORD', `Member ${member.MEMBER_ID} mengubah password sendiri.`, member.ID);
        await saveDatabase(db);
        return { ok: true as const };
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ ok: true, message: 'Password berhasil diperbarui.' });
    } catch (err) {
      console.error('Change password error:', err);
      res.status(500).json({ error: 'Gagal memperbarui password.' });
    }
  });

  // ---------- ADMIN ROUTES ----------

  app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const activeAnn = db.ANNOUNCEMENTS.filter((a) => a.STATUS === 'ACTIVE').length;
      const stats = computeDashboardStats(db.USERS, db.URL_LIBRARY, db.CATEGORIES, activeAnn);
      res.json({
        stats,
        recentLogs: db.ACTIVITY_LOG.slice(0, 20),
      });
    } catch (err) {
      console.error('Admin overview error:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan Admin.' });
    }
  });

  // Admin: Members CRUD
  app.get('/api/admin/members', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const members = db.USERS.filter((u) => u.USER_ROLE === 'MEMBER')
        .map((m) => ({
          ...sanitizeUser(m),
          MEMBERSHIP_STATUS: computeEffectiveMemberStatus(m),
        }))
        .sort((a, b) => a.MEMBER_ID.localeCompare(b.MEMBER_ID));
      res.json({ members });
    } catch (err) {
      console.error('Get members error:', err);
      res.status(500).json({ error: 'Gagal memuat daftar member.' });
    }
  });

  app.get('/api/admin/members/next-id', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const nextId = generateNextMemberId(db.USERS.map((u) => u.MEMBER_ID));
      res.json({ nextId });
    } catch (err) {
      console.error('Next member ID error:', err);
      res.status(500).json({ error: 'Gagal menghasilkan ID member berikutnya.' });
    }
  });

  app.post('/api/admin/members', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const fullName = String(req.body?.FULL_NAME || '').trim();
      const customMemberId = String(req.body?.MEMBER_ID || '').trim().toUpperCase();
      const whatsapp = String(req.body?.WHATSAPP || '').trim();
      const address = String(req.body?.ADDRESS || '').trim();
      const city = String(req.body?.CITY || '').trim();
      const password = String(req.body?.PASSWORD || '');
      const joinDate = String(req.body?.JOIN_DATE || new Date().toISOString().slice(0, 10)).trim();
      const expiryDate = String(req.body?.EXPIRY_DATE || '').trim();
      const status = (String(req.body?.MEMBERSHIP_STATUS || 'ACTIVE').toUpperCase() as MembershipStatus);
      const adminNote = String(req.body?.ADMIN_NOTE || '').trim();

      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Nama lengkap member wajib diisi.' });
        return;
      }
      if (!password || password.length < 6) {
        res.status(400).json({ error: 'Password awal minimal 6 karakter.' });
        return;
      }
      if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Status member tidak valid.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const memberId = customMemberId || generateNextMemberId(db.USERS.map((u) => u.MEMBER_ID));

        if (db.USERS.some((u) => u.MEMBER_ID.toUpperCase() === memberId)) {
          return { duplicate: true as const };
        }

        const id = generateSequentialCode(
          db.USERS.map((u) => u.ID),
          'USR-',
          4,
        );
        const nowIso = new Date().toISOString();
        const { hash, salt } = hashPassword(password);

        const newUser: UserRecord = {
          ID: id,
          MEMBER_ID: memberId,
          FULL_NAME: fullName,
          PASSWORD_HASH: hash,
          PASSWORD_SALT: salt,
          WHATSAPP: whatsapp,
          ADDRESS: address,
          CITY: city,
          USER_ROLE: 'MEMBER',
          MEMBERSHIP_STATUS: status,
          JOIN_DATE: joinDate || nowIso.slice(0, 10),
          EXPIRY_DATE: expiryDate,
          ADMIN_NOTE: adminNote,
          LAST_LOGIN: '',
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };

        db.USERS.push(newUser);
        appendActivityLog(
          db,
          req.authUser!,
          'CREATE_MEMBER',
          `Menambahkan member baru ${newUser.FULL_NAME} (${newUser.MEMBER_ID}).`,
          newUser.ID,
        );
        await saveDatabase(db);
        return { duplicate: false as const, member: sanitizeUser(newUser) };
      });

      if (result.duplicate) {
        res.status(400).json({ error: 'ID Member sudah terdaftar. Gunakan ID unik lainnya.' });
        return;
      }
      res.status(201).json({ member: result.member });
    } catch (err) {
      console.error('Create member error:', err);
      res.status(500).json({ error: 'Gagal menambahkan member baru.' });
    }
  });

  app.put('/api/admin/members/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const fullName = String(req.body?.FULL_NAME || '').trim();
      const whatsapp = String(req.body?.WHATSAPP || '').trim();
      const address = String(req.body?.ADDRESS || '').trim();
      const city = String(req.body?.CITY || '').trim();
      const joinDate = String(req.body?.JOIN_DATE || '').trim();
      const expiryDate = String(req.body?.EXPIRY_DATE || '').trim();
      const status = String(req.body?.MEMBERSHIP_STATUS || 'ACTIVE').toUpperCase() as MembershipStatus;
      const adminNote = String(req.body?.ADMIN_NOTE || '').trim();

      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Nama lengkap member wajib diisi.' });
        return;
      }
      if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Status keanggotaan tidak valid.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (!member) return null;

        member.FULL_NAME = fullName;
        member.WHATSAPP = whatsapp;
        member.ADDRESS = address;
        member.CITY = city;
        if (joinDate) member.JOIN_DATE = joinDate;
        member.EXPIRY_DATE = expiryDate;
        member.MEMBERSHIP_STATUS = status;
        member.ADMIN_NOTE = adminNote;
        member.UPDATED_AT = new Date().toISOString();

        appendActivityLog(
          db,
          req.authUser!,
          'UPDATE_MEMBER',
          `Memperbarui data member ${member.FULL_NAME} (${member.MEMBER_ID}).`,
          member.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(member);
      });

      if (!result) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ member: result });
    } catch (err) {
      console.error('Update member error:', err);
      res.status(500).json({ error: 'Gagal memperbarui data member.' });
    }
  });

  app.patch('/api/admin/members/:id/status', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const status = String(req.body?.MEMBERSHIP_STATUS || '').toUpperCase() as MembershipStatus;
      if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ error: 'Status keanggotaan tidak valid.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (!member) return null;
        member.MEMBERSHIP_STATUS = status;
        member.UPDATED_AT = new Date().toISOString();
        appendActivityLog(
          db,
          req.authUser!,
          'UPDATE_MEMBER_STATUS',
          `Mengubah status ${member.MEMBER_ID} menjadi ${status}.`,
          member.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(member);
      });

      if (!result) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ member: result });
    } catch (err) {
      console.error('Update status error:', err);
      res.status(500).json({ error: 'Gagal mengubah status member.' });
    }
  });

  app.post('/api/admin/members/:id/reset-password', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const newPassword = String(req.body?.newPassword || '');
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const member = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (!member) return null;
        const { hash, salt } = hashPassword(newPassword);
        member.PASSWORD_HASH = hash;
        member.PASSWORD_SALT = salt;
        member.UPDATED_AT = new Date().toISOString();
        appendActivityLog(
          db,
          req.authUser!,
          'RESET_PASSWORD',
          `Mereset password member ${member.FULL_NAME} (${member.MEMBER_ID}).`,
          member.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(member);
      });

      if (!result) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, member: result });
    } catch (err) {
      console.error('Reset password error:', err);
      res.status(500).json({ error: 'Gagal mereset password member.' });
    }
  });

  app.delete('/api/admin/members/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const deleted = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const idx = db.USERS.findIndex((u) => u.ID === targetId && u.USER_ROLE === 'MEMBER');
        if (idx === -1) return null;
        const [removed] = db.USERS.splice(idx, 1);
        appendActivityLog(
          db,
          req.authUser!,
          'DELETE_MEMBER',
          `Menghapus member ${removed.FULL_NAME} (${removed.MEMBER_ID}).`,
          removed.ID,
        );
        await saveDatabase(db);
        return removed.MEMBER_ID;
      });

      if (!deleted) {
        res.status(404).json({ error: 'Member tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, deletedMemberId: deleted });
    } catch (err) {
      console.error('Delete member error:', err);
      res.status(500).json({ error: 'Gagal menghapus member.' });
    }
  });

  // Admin: URL Library CRUD
  app.get('/api/admin/urls', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const urls = filterAndSortUrls(db.URL_LIBRARY, { onlyActive: false, sortBy: 'order' });
      res.json({ urls });
    } catch (err) {
      console.error('Get URLs error:', err);
      res.status(500).json({ error: 'Gagal memuat URL Library.' });
    }
  });

  app.post('/api/admin/urls', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const title = String(req.body?.TITLE || '').trim();
      const categoryId = String(req.body?.CATEGORY_ID || '').trim();
      const shortDesc = String(req.body?.SHORT_DESCRIPTION || '').trim();
      const fullDesc = String(req.body?.FULL_DESCRIPTION || '').trim();
      const destUrl = String(req.body?.DESTINATION_URL || '').trim();
      const previewUrl = String(req.body?.PREVIEW_URL || '').trim();
      const coverImage = String(req.body?.COVER_IMAGE || '').trim();
      const icon = String(req.body?.ICON || 'Link').trim();
      const pubStatus = String(req.body?.PUBLICATION_STATUS || 'ACTIVE').toUpperCase() as PublicationStatus;
      const displayOrder = Number(req.body?.DISPLAY_ORDER) || 1;

      if (!title || !categoryId || !shortDesc) {
        res.status(400).json({ error: 'Judul, kategori, dan deskripsi singkat wajib diisi.' });
        return;
      }
      if (!isValidHttpUrl(destUrl)) {
        res.status(400).json({ error: 'URL Tujuan harus valid dan diawali http:// atau https://.' });
        return;
      }
      if (previewUrl && !isValidHttpUrl(previewUrl)) {
        res.status(400).json({ error: 'URL Preview harus diawali http:// atau https://.' });
        return;
      }
      if (coverImage && !isValidCoverAssetOrUrl(coverImage)) {
        res.status(400).json({ error: 'Gambar Cover harus URL http(s):// yang valid atau aset lokal.' });
        return;
      }
      if (!['ACTIVE', 'DRAFT', 'INACTIVE'].includes(pubStatus)) {
        res.status(400).json({ error: 'Status publikasi tidak valid.' });
        return;
      }

      const created = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();
        const urlId = generateSequentialCode(
          db.URL_LIBRARY.map((u) => u.URL_ID),
          'URL-',
          3,
        );
        const record: UrlLibraryRecord = {
          URL_ID: urlId,
          TITLE: title,
          CATEGORY_ID: categoryId,
          SHORT_DESCRIPTION: shortDesc,
          FULL_DESCRIPTION: fullDesc || shortDesc,
          DESTINATION_URL: destUrl,
          PREVIEW_URL: previewUrl,
          COVER_IMAGE: coverImage,
          ICON: icon,
          PUBLICATION_STATUS: pubStatus,
          DISPLAY_ORDER: displayOrder,
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };
        db.URL_LIBRARY.push(record);
        appendActivityLog(db, req.authUser!, 'CREATE_URL', `Menambahkan URL Library: ${record.TITLE}.`, record.URL_ID);
        await saveDatabase(db);
        return record;
      });

      res.status(201).json({ url: created });
    } catch (err) {
      console.error('Create URL error:', err);
      res.status(500).json({ error: 'Gagal menambahkan URL Library.' });
    }
  });

  app.put('/api/admin/urls/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const title = String(req.body?.TITLE || '').trim();
      const categoryId = String(req.body?.CATEGORY_ID || '').trim();
      const shortDesc = String(req.body?.SHORT_DESCRIPTION || '').trim();
      const fullDesc = String(req.body?.FULL_DESCRIPTION || '').trim();
      const destUrl = String(req.body?.DESTINATION_URL || '').trim();
      const previewUrl = String(req.body?.PREVIEW_URL || '').trim();
      const coverImage = String(req.body?.COVER_IMAGE || '').trim();
      const icon = String(req.body?.ICON || 'Link').trim();
      const pubStatus = String(req.body?.PUBLICATION_STATUS || 'ACTIVE').toUpperCase() as PublicationStatus;
      const displayOrder = Number(req.body?.DISPLAY_ORDER) || 1;

      if (!title || !categoryId || !shortDesc) {
        res.status(400).json({ error: 'Judul, kategori, dan deskripsi singkat wajib diisi.' });
        return;
      }
      if (!isValidHttpUrl(destUrl)) {
        res.status(400).json({ error: 'URL Tujuan harus valid dan diawali http:// atau https://.' });
        return;
      }
      if (previewUrl && !isValidHttpUrl(previewUrl)) {
        res.status(400).json({ error: 'URL Preview harus diawali http:// atau https://.' });
        return;
      }
      if (coverImage && !isValidCoverAssetOrUrl(coverImage)) {
        res.status(400).json({ error: 'Gambar Cover harus URL http(s):// yang valid atau aset lokal.' });
        return;
      }
      if (!['ACTIVE', 'DRAFT', 'INACTIVE'].includes(pubStatus)) {
        res.status(400).json({ error: 'Status publikasi tidak valid.' });
        return;
      }

      const updated = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const item = db.URL_LIBRARY.find((u) => u.URL_ID === targetId);
        if (!item) return null;
        item.TITLE = title;
        item.CATEGORY_ID = categoryId;
        item.SHORT_DESCRIPTION = shortDesc;
        item.FULL_DESCRIPTION = fullDesc || shortDesc;
        item.DESTINATION_URL = destUrl;
        item.PREVIEW_URL = previewUrl;
        item.COVER_IMAGE = coverImage;
        item.ICON = icon;
        item.PUBLICATION_STATUS = pubStatus;
        item.DISPLAY_ORDER = displayOrder;
        item.UPDATED_AT = new Date().toISOString();

        appendActivityLog(db, req.authUser!, 'UPDATE_URL', `Memperbarui URL Library: ${item.TITLE}.`, item.URL_ID);
        await saveDatabase(db);
        return item;
      });

      if (!updated) {
        res.status(404).json({ error: 'Item URL tidak ditemukan.' });
        return;
      }
      res.json({ url: updated });
    } catch (err) {
      console.error('Update URL error:', err);
      res.status(500).json({ error: 'Gagal memperbarui URL Library.' });
    }
  });

  app.delete('/api/admin/urls/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const removed = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const idx = db.URL_LIBRARY.findIndex((u) => u.URL_ID === targetId);
        if (idx === -1) return null;
        const [item] = db.URL_LIBRARY.splice(idx, 1);
        appendActivityLog(db, req.authUser!, 'DELETE_URL', `Menghapus URL Library: ${item.TITLE}.`, item.URL_ID);
        await saveDatabase(db);
        return item;
      });

      if (!removed) {
        res.status(404).json({ error: 'Item URL tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete URL error:', err);
      res.status(500).json({ error: 'Gagal menghapus URL Library.' });
    }
  });

  // Admin: Categories CRUD
  app.get('/api/admin/categories', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const categories = [...db.CATEGORIES].sort((a, b) => a.DISPLAY_ORDER - b.DISPLAY_ORDER);
      res.json({ categories });
    } catch (err) {
      console.error('Get categories error:', err);
      res.status(500).json({ error: 'Gagal memuat kategori.' });
    }
  });

  app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const name = String(req.body?.CATEGORY_NAME || '').trim();
      const desc = String(req.body?.CATEGORY_DESCRIPTION || '').trim();
      const icon = String(req.body?.ICON || 'Folder').trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const order = Number(req.body?.DISPLAY_ORDER) || 99;

      if (!name) {
        res.status(400).json({ error: 'Nama kategori wajib diisi.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        if (db.CATEGORIES.some((c) => c.CATEGORY_NAME.toLowerCase() === name.toLowerCase())) {
          return { duplicate: true as const };
        }
        const catId = generateSequentialCode(
          db.CATEGORIES.map((c) => c.CATEGORY_ID),
          'CAT-',
          3,
        );
        const record: CategoryRecord = {
          CATEGORY_ID: catId,
          CATEGORY_NAME: name,
          CATEGORY_DESCRIPTION: desc,
          ICON: icon,
          STATUS: status,
          DISPLAY_ORDER: order,
          CREATED_AT: new Date().toISOString(),
        };
        db.CATEGORIES.push(record);
        appendActivityLog(db, req.authUser!, 'CREATE_CATEGORY', `Menambahkan kategori: ${record.CATEGORY_NAME}.`, record.CATEGORY_ID);
        await saveDatabase(db);
        return { duplicate: false as const, category: record };
      });

      if (result.duplicate) {
        res.status(400).json({ error: 'Nama kategori sudah tersedia.' });
        return;
      }
      res.status(201).json({ category: result.category });
    } catch (err) {
      console.error('Create category error:', err);
      res.status(500).json({ error: 'Gagal menambahkan kategori.' });
    }
  });

  app.put('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const name = String(req.body?.CATEGORY_NAME || '').trim();
      const desc = String(req.body?.CATEGORY_DESCRIPTION || '').trim();
      const icon = String(req.body?.ICON || 'Folder').trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const order = Number(req.body?.DISPLAY_ORDER) || 1;

      if (!name) {
        res.status(400).json({ error: 'Nama kategori wajib diisi.' });
        return;
      }

      const updated = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const cat = db.CATEGORIES.find((c) => c.CATEGORY_ID === targetId);
        if (!cat) return null;
        cat.CATEGORY_NAME = name;
        cat.CATEGORY_DESCRIPTION = desc;
        cat.ICON = icon;
        cat.STATUS = status;
        cat.DISPLAY_ORDER = order;
        appendActivityLog(db, req.authUser!, 'UPDATE_CATEGORY', `Memperbarui kategori: ${cat.CATEGORY_NAME}.`, cat.CATEGORY_ID);
        await saveDatabase(db);
        return cat;
      });

      if (!updated) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }
      res.json({ category: updated });
    } catch (err) {
      console.error('Update category error:', err);
      res.status(500).json({ error: 'Gagal memperbarui kategori.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const inUse = db.URL_LIBRARY.some((u) => u.CATEGORY_ID === targetId);
        if (inUse) {
          return { inUse: true as const };
        }
        const idx = db.CATEGORIES.findIndex((c) => c.CATEGORY_ID === targetId);
        if (idx === -1) return { notFound: true as const };
        const [removed] = db.CATEGORIES.splice(idx, 1);
        appendActivityLog(db, req.authUser!, 'DELETE_CATEGORY', `Menghapus kategori: ${removed.CATEGORY_NAME}.`, removed.CATEGORY_ID);
        await saveDatabase(db);
        return { ok: true as const };
      });

      if ('inUse' in result) {
        res.status(400).json({ error: 'Kategori masih digunakan oleh item URL Library. Ubah kategori URL terkait terlebih dahulu.' });
        return;
      }
      if ('notFound' in result) {
        res.status(404).json({ error: 'Kategori tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete category error:', err);
      res.status(500).json({ error: 'Gagal menghapus kategori.' });
    }
  });

  // Admin: Announcements CRUD
  app.get('/api/admin/announcements', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const announcements = [...db.ANNOUNCEMENTS].sort(
        (a, b) => new Date(b.PUBLICATION_DATE).getTime() - new Date(a.PUBLICATION_DATE).getTime(),
      );
      res.json({ announcements });
    } catch (err) {
      console.error('Get announcements error:', err);
      res.status(500).json({ error: 'Gagal memuat pengumuman.' });
    }
  });

  app.post('/api/admin/announcements', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const title = String(req.body?.TITLE || '').trim();
      const content = String(req.body?.CONTENT || '').trim();
      const pubDate = String(req.body?.PUBLICATION_DATE || new Date().toISOString().slice(0, 10)).trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (!title || !content) {
        res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
        return;
      }

      const created = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();
        const annId = generateSequentialCode(
          db.ANNOUNCEMENTS.map((a) => a.ANNOUNCEMENT_ID),
          'ANN-',
          3,
        );
        const record: AnnouncementRecord = {
          ANNOUNCEMENT_ID: annId,
          TITLE: title,
          CONTENT: content,
          PUBLICATION_DATE: pubDate || nowIso.slice(0, 10),
          STATUS: status,
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };
        db.ANNOUNCEMENTS.push(record);
        appendActivityLog(db, req.authUser!, 'CREATE_ANNOUNCEMENT', `Menerbitkan pengumuman: ${record.TITLE}.`, record.ANNOUNCEMENT_ID);
        await saveDatabase(db);
        return record;
      });

      res.status(201).json({ announcement: created });
    } catch (err) {
      console.error('Create announcement error:', err);
      res.status(500).json({ error: 'Gagal menambahkan pengumuman.' });
    }
  });

  app.put('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const title = String(req.body?.TITLE || '').trim();
      const content = String(req.body?.CONTENT || '').trim();
      const pubDate = String(req.body?.PUBLICATION_DATE || '').trim();
      const status = String(req.body?.STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (!title || !content) {
        res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
        return;
      }

      const updated = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const item = db.ANNOUNCEMENTS.find((a) => a.ANNOUNCEMENT_ID === targetId);
        if (!item) return null;
        item.TITLE = title;
        item.CONTENT = content;
        if (pubDate) item.PUBLICATION_DATE = pubDate;
        item.STATUS = status;
        item.UPDATED_AT = new Date().toISOString();
        appendActivityLog(db, req.authUser!, 'UPDATE_ANNOUNCEMENT', `Memperbarui pengumuman: ${item.TITLE}.`, item.ANNOUNCEMENT_ID);
        await saveDatabase(db);
        return item;
      });

      if (!updated) {
        res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
        return;
      }
      res.json({ announcement: updated });
    } catch (err) {
      console.error('Update announcement error:', err);
      res.status(500).json({ error: 'Gagal memperbarui pengumuman.' });
    }
  });

  app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const removed = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const idx = db.ANNOUNCEMENTS.findIndex((a) => a.ANNOUNCEMENT_ID === targetId);
        if (idx === -1) return null;
        const [item] = db.ANNOUNCEMENTS.splice(idx, 1);
        appendActivityLog(db, req.authUser!, 'DELETE_ANNOUNCEMENT', `Menghapus pengumuman: ${item.TITLE}.`, item.ANNOUNCEMENT_ID);
        await saveDatabase(db);
        return item;
      });
      if (!removed) {
        res.status(404).json({ error: 'Pengumuman tidak ditemukan.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete announcement error:', err);
      res.status(500).json({ error: 'Gagal menghapus pengumuman.' });
    }
  });

  // Admin: Admin Accounts Management (Pengelola)
  app.get('/api/admin/admins', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      const defaults = getConfiguredAdminDefaults();
      const defaultUsernameNorm = normalizeAdminId(defaults.username);
      const admins = db.USERS.filter(
        (u) =>
          u.USER_ROLE === 'ADMIN' &&
          (!defaults.hasExplicitEnvAdmin || normalizeAdminId(u.MEMBER_ID) !== defaultUsernameNorm),
      )
        .map((a) => sanitizeUser(a))
        .sort((a, b) => a.MEMBER_ID.localeCompare(b.MEMBER_ID));

      if (defaults.hasExplicitEnvAdmin) {
        admins.unshift({
          ID: 'ENV-ADMIN',
          MEMBER_ID: defaults.username,
          FULL_NAME: 'Indah Nilasari, S.Pd.',
          WHATSAPP: '',
          ADDRESS: 'Garden Flower Indah',
          CITY: 'Batu, Jawa Timur',
          USER_ROLE: 'ADMIN',
          MEMBERSHIP_STATUS: 'ACTIVE',
          JOIN_DATE: '2026-01-01',
          EXPIRY_DATE: '',
          ADMIN_NOTE: 'Admin Environment (dikelola via variabel server).',
          LAST_LOGIN: '',
          CREATED_AT: '2026-01-01T00:00:00.000Z',
          UPDATED_AT: '2026-01-01T00:00:00.000Z',
        });
      }

      res.json({ admins });
    } catch (err) {
      console.error('Get admins error:', err);
      res.status(500).json({ error: 'Gagal memuat daftar akun pengelola admin.' });
    }
  });

  app.post('/api/admin/admins', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const adminIdRaw = String(req.body?.MEMBER_ID || '').trim();
      const adminIdNorm = normalizeAdminId(adminIdRaw);
      const fullName = String(req.body?.FULL_NAME || '').trim();
      const password = String(req.body?.PASSWORD || '');
      const whatsapp = String(req.body?.WHATSAPP || '').trim();
      const adminNote = String(req.body?.ADMIN_NOTE || '').trim();
      const status = String(req.body?.MEMBERSHIP_STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (!isValidAdminId(adminIdRaw)) {
        res.status(400).json({
          error: 'ID Admin harus 4–32 karakter (hanya huruf, angka, tanda hubung -, atau garis bawah _).',
        });
        return;
      }
      if (!fullName || fullName.length < 2 || fullName.length > 100) {
        res.status(400).json({ error: 'Nama pengelola wajib diisi (2–100 karakter).' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password Admin minimal 6 karakter dan maksimal 128 karakter.' });
        return;
      }

      const defaults = getConfiguredAdminDefaults();
      if (defaults.hasExplicitEnvAdmin && adminIdNorm === normalizeAdminId(defaults.username)) {
        res.status(400).json({ error: `ID ${defaults.username} sedang digunakan oleh Admin Environment.` });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        if (db.USERS.some((u) => normalizeAdminId(u.MEMBER_ID) === adminIdNorm)) {
          return { duplicate: true as const };
        }

        const id = generateSequentialCode(
          db.USERS.filter((u) => u.USER_ROLE === 'ADMIN').map((u) => u.ID),
          'USR-ADMIN-',
          2,
        );
        const nowIso = new Date().toISOString();
        const { hash, salt } = hashPassword(password);

        const newAdmin: UserRecord = {
          ID: id,
          MEMBER_ID: adminIdRaw,
          FULL_NAME: fullName,
          PASSWORD_HASH: hash,
          PASSWORD_SALT: salt,
          WHATSAPP: whatsapp,
          ADDRESS: 'Garden Flower Indah',
          CITY: 'Indonesia',
          USER_ROLE: 'ADMIN',
          MEMBERSHIP_STATUS: status,
          JOIN_DATE: nowIso.slice(0, 10),
          EXPIRY_DATE: '',
          ADMIN_NOTE: adminNote || 'Akun pengelola Admin Gardenind.',
          LAST_LOGIN: '',
          CREATED_AT: nowIso,
          UPDATED_AT: nowIso,
        };

        db.USERS.push(newAdmin);
        appendActivityLog(
          db,
          req.authUser!,
          'CREATE_ADMIN',
          `Menambahkan akun pengelola Admin baru: ${newAdmin.FULL_NAME} (${newAdmin.MEMBER_ID}).`,
          newAdmin.ID,
        );
        await saveDatabase(db);
        return { duplicate: false as const, admin: sanitizeUser(newAdmin) };
      });

      if (result.duplicate) {
        res.status(400).json({ error: 'ID tersebut sudah digunakan akun lain. Pilih ID Admin yang unik.' });
        return;
      }
      res.status(201).json({ admin: result.admin });
    } catch (err) {
      console.error('Create admin error:', err);
      res.status(500).json({ error: 'Gagal menambahkan akun pengelola admin.' });
    }
  });

  app.put('/api/admin/admins/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      if (targetId === 'ENV-ADMIN') {
        res.status(400).json({ error: 'Akun Admin Environment hanya dapat diubah melalui pengaturan secret server.' });
        return;
      }

      const adminIdRaw = String(req.body?.MEMBER_ID || '').trim();
      const adminIdNorm = normalizeAdminId(adminIdRaw);
      const fullName = String(req.body?.FULL_NAME || '').trim();
      const whatsapp = String(req.body?.WHATSAPP || '').trim();
      const adminNote = String(req.body?.ADMIN_NOTE || '').trim();
      const status = String(req.body?.MEMBERSHIP_STATUS || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (!isValidAdminId(adminIdRaw)) {
        res.status(400).json({
          error: 'ID Admin harus 4–32 karakter (hanya huruf, angka, tanda hubung -, atau garis bawah _).',
        });
        return;
      }
      if (!fullName || fullName.length < 2 || fullName.length > 100) {
        res.status(400).json({ error: 'Nama pengelola wajib diisi (2–100 karakter).' });
        return;
      }

      const defaults = getConfiguredAdminDefaults();
      if (defaults.hasExplicitEnvAdmin && adminIdNorm === normalizeAdminId(defaults.username)) {
        res.status(400).json({ error: `ID ${defaults.username} sedang digunakan oleh Admin Environment.` });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const admins = db.USERS.filter((u) => u.USER_ROLE === 'ADMIN');
        const target = admins.find((u) => u.ID === targetId);
        if (!target) return { notFound: true as const };

        if (db.USERS.some((u) => u.ID !== targetId && normalizeAdminId(u.MEMBER_ID) === adminIdNorm)) {
          return { duplicate: true as const };
        }

        if (status === 'INACTIVE' && target.MEMBERSHIP_STATUS === 'ACTIVE') {
          const check = canDeactivateOrDeleteAdmin(admins, targetId, req.authUser!.ID, defaults.hasExplicitEnvAdmin);
          if (!check.allowed) {
            return { blocked: check.reason || 'Aksi tidak diizinkan.' };
          }
        }

        const prevMemberId = target.MEMBER_ID;
        target.MEMBER_ID = adminIdRaw;
        target.FULL_NAME = fullName;
        target.WHATSAPP = whatsapp;
        target.ADMIN_NOTE = adminNote;
        target.MEMBERSHIP_STATUS = status;
        target.UPDATED_AT = new Date().toISOString();

        appendActivityLog(
          db,
          req.authUser!,
          'UPDATE_ADMIN',
          `Memperbarui akun Admin ${target.FULL_NAME} (${prevMemberId} → ${target.MEMBER_ID}, status: ${target.MEMBERSHIP_STATUS}).`,
          target.ID,
        );
        await saveDatabase(db);
        return { admin: sanitizeUser(target) };
      });

      if ('notFound' in result) {
        res.status(404).json({ error: 'Akun Admin tidak ditemukan.' });
        return;
      }
      if ('duplicate' in result) {
        res.status(400).json({ error: 'ID Admin sudah digunakan akun lain.' });
        return;
      }
      if ('blocked' in result) {
        res.status(400).json({ error: result.blocked });
        return;
      }
      res.json({ admin: result.admin });
    } catch (err) {
      console.error('Update admin error:', err);
      res.status(500).json({ error: 'Gagal memperbarui akun pengelola admin.' });
    }
  });

  app.post('/api/admin/admins/:id/reset-password', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      if (targetId === 'ENV-ADMIN') {
        res.status(400).json({ error: 'Password Admin Environment dikelola melalui GARDENIND_ADMIN_PASSCODE di server.' });
        return;
      }

      const newPassword = String(req.body?.newPassword || '');
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'Password baru minimal 6 karakter dan maksimal 128 karakter.' });
        return;
      }

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const target = db.USERS.find((u) => u.ID === targetId && u.USER_ROLE === 'ADMIN');
        if (!target) return null;

        const { hash, salt } = hashPassword(newPassword);
        target.PASSWORD_HASH = hash;
        target.PASSWORD_SALT = salt;
        target.ADMIN_NOTE = 'Password Admin diperbarui secara manual (v2).';
        target.UPDATED_AT = new Date().toISOString();

        appendActivityLog(
          db,
          req.authUser!,
          'RESET_ADMIN_PASSWORD',
          `Memperbarui password akun Admin ${target.FULL_NAME} (${target.MEMBER_ID}).`,
          target.ID,
        );
        await saveDatabase(db);
        return sanitizeUser(target);
      });

      if (!result) {
        res.status(404).json({ error: 'Akun Admin tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, admin: result });
    } catch (err) {
      console.error('Reset admin password error:', err);
      res.status(500).json({ error: 'Gagal memperbarui password Admin.' });
    }
  });

  app.delete('/api/admin/admins/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const targetId = req.params.id;
      const hasEnvAdmin = getConfiguredAdminDefaults().hasExplicitEnvAdmin;

      const result = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const admins = db.USERS.filter((u) => u.USER_ROLE === 'ADMIN');
        const check = canDeactivateOrDeleteAdmin(admins, targetId, req.authUser!.ID, hasEnvAdmin);
        if (!check.allowed) {
          return { blocked: check.reason || 'Aksi tidak diizinkan.' };
        }

        const idx = db.USERS.findIndex((u) => u.ID === targetId && u.USER_ROLE === 'ADMIN');
        if (idx === -1) return { notFound: true as const };

        const [removed] = db.USERS.splice(idx, 1);
        appendActivityLog(
          db,
          req.authUser!,
          'DELETE_ADMIN',
          `Menghapus akun pengelola Admin ${removed.FULL_NAME} (${removed.MEMBER_ID}).`,
          removed.ID,
        );
        await saveDatabase(db);
        return { deletedAdminId: removed.MEMBER_ID };
      });

      if ('blocked' in result) {
        res.status(400).json({ error: result.blocked });
        return;
      }
      if ('notFound' in result) {
        res.status(404).json({ error: 'Akun Admin tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, deletedAdminId: result.deletedAdminId });
    } catch (err) {
      console.error('Delete admin error:', err);
      res.status(500).json({ error: 'Gagal menghapus akun pengelola admin.' });
    }
  });

  // Admin: Settings, Safe Migration, Google Apps Script Bridge Status & Bundle
  app.get('/api/admin/settings', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const db = await loadDatabase();
      res.json({
        settings: db.SETTINGS,
        logs: db.ACTIVITY_LOG.slice(0, 100),
        gasStatus: getGasConfigStatus(),
        syncInfo: getLastSyncInfo(),
      });
    } catch (err) {
      console.error('Get settings error:', err);
      res.status(500).json({ error: 'Gagal memuat pengaturan.' });
    }
  });

  app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const updates = Array.isArray(req.body?.settings)
        ? (req.body.settings as Array<{ SETTING_KEY: string; SETTING_VALUE: string }>)
        : [];
      const updatedSettings = await withDbLock(async () => {
        const db = await loadDatabase(true);
        const nowIso = new Date().toISOString();
        for (const item of updates) {
          const key = String(item?.SETTING_KEY || '').trim();
          const val = String(item?.SETTING_VALUE ?? '').trim();
          const existing = db.SETTINGS.find((s) => s.SETTING_KEY === key);
          if (existing) {
            existing.SETTING_VALUE = val;
            existing.UPDATED_AT = nowIso;
          }
        }
        appendActivityLog(db, req.authUser!, 'UPDATE_SETTINGS', 'Memperbarui pengaturan sistem portal.', 'SETTINGS');
        await saveDatabase(db);
        return db.SETTINGS;
      });
      res.json({ settings: updatedSettings });
    } catch (err) {
      console.error('Update settings error:', err);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan.' });
    }
  });

  app.post('/api/admin/safe-migrate', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const result = await withDbLock(async () => {
        const existing = await loadDatabase(true);
        const beforeMembers = existing.USERS.length;
        const migrated = safeMigrateDatabase(existing, new Date().toISOString());
        appendActivityLog(
          migrated.db,
          req.authUser!,
          'SAFE_MIGRATION',
          `Safe migration selesai. Member tetap: ${beforeMembers}, kategori ditambahkan: ${migrated.addedCategories}, pengaturan ditambahkan: ${migrated.addedSettings}.`,
          'DATABASE',
        );
        await saveDatabase(migrated.db);
        return {
          preservedUsers: beforeMembers,
          addedCategories: migrated.addedCategories,
          addedSettings: migrated.addedSettings,
        };
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Safe migration error:', err);
      res.status(500).json({ error: 'Gagal menjalankan pemeriksaan database.' });
    }
  });

  app.post('/api/admin/gas-config', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const rawUrl = String(req.body?.gasWebAppUrl || '').trim();
      const rawSecret = String(req.body?.gasApiSecret || '').trim();

      const urlCheck = validateGasExecUrl(rawUrl);
      if (!urlCheck.valid) {
        res.status(400).json({ error: urlCheck.error || 'URL Web App Apps Script (/exec) tidak valid.' });
        return;
      }

      const effectiveSecret = rawSecret || getEffectiveGasCredentials().apiSecret;

      const pingResult = await pingGasServer({
        webAppUrl: urlCheck.normalizedUrl,
        ...(effectiveSecret ? { apiSecret: effectiveSecret } : {}),
      });

      const updatedStatus = saveGasRuntimeConfig({
        webAppUrl: urlCheck.normalizedUrl,
        ...(rawSecret ? { apiSecret: rawSecret } : {}),
      });

      const syncRes = await withDbLock(async () => {
        const synced = await syncDatabaseWithGas();
        appendActivityLog(
          synced.db,
          req.authUser!,
          'GAS_CONFIG_SYNC',
          `Menghubungkan & menyinkronkan URL Web App Apps Script (${updatedStatus.maskedUrl}).`,
          pingResult.spreadsheetId || 'GAS',
        );
        await saveDatabase(synced.db);
        return synced;
      });

      res.json({
        ok: true,
        gasStatus: updatedStatus,
        syncInfo: getLastSyncInfo(),
        direction: syncRes.direction,
        spreadsheetId: pingResult.spreadsheetId || syncRes.spreadsheetId || '',
        spreadsheetUrl: pingResult.spreadsheetUrl || syncRes.spreadsheetUrl || '',
        timestamp: pingResult.timestamp || syncRes.syncedAt || new Date().toISOString(),
      });
    } catch (err) {
      console.error('Save GAS config error:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menghubungkan URL Web App Apps Script.',
      });
    }
  });

  app.post('/api/admin/test-gas', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const rawUrl = String(req.body?.gasWebAppUrl || '').trim();
      const rawSecret = String(req.body?.gasApiSecret || '').trim();

      if (rawUrl) {
        const urlCheck = validateGasExecUrl(rawUrl);
        if (!urlCheck.valid) {
          res.status(400).json({ error: urlCheck.error || 'URL Web App Apps Script (/exec) tidak valid.' });
          return;
        }
        const effectiveSecret = rawSecret || getEffectiveGasCredentials().apiSecret;
        const pingResult = await pingGasServer({
          webAppUrl: urlCheck.normalizedUrl,
          ...(effectiveSecret ? { apiSecret: effectiveSecret } : {}),
        });
        const updatedStatus = saveGasRuntimeConfig({
          webAppUrl: urlCheck.normalizedUrl,
          ...(rawSecret ? { apiSecret: rawSecret } : {}),
        });
        const syncRes = await withDbLock(async () => {
          const synced = await syncDatabaseWithGas();
          appendActivityLog(
            synced.db,
            req.authUser!,
            'GAS_SYNC_TEST',
            `Menguji & menyinkronkan bridge Google Apps Script (${updatedStatus.maskedUrl}) berhasil.`,
            pingResult.spreadsheetId || 'GAS',
          );
          await saveDatabase(synced.db);
          return synced;
        });
        res.json({
          ok: true,
          gasStatus: updatedStatus,
          syncInfo: getLastSyncInfo(),
          spreadsheetId: pingResult.spreadsheetId || syncRes.spreadsheetId || '',
          spreadsheetUrl: pingResult.spreadsheetUrl || syncRes.spreadsheetUrl || '',
          timestamp: pingResult.timestamp || syncRes.syncedAt || new Date().toISOString(),
        });
        return;
      }

      const status = getGasConfigStatus();
      if (!status.configured) {
        res.status(400).json({
          error: 'Masukkan URL Web App Apps Script (/exec) terlebih dahulu.',
        });
        return;
      }

      const pingResult = await pingGasServer();
      const syncRes = await withDbLock(async () => {
        const synced = await syncDatabaseWithGas();
        appendActivityLog(
          synced.db,
          req.authUser!,
          'GAS_SYNC_TEST',
          'Menguji koneksi bridge Google Apps Script & Google Sheets berhasil.',
          pingResult.spreadsheetId || 'GAS',
        );
        await saveDatabase(synced.db);
        return synced;
      });
      res.json({
        ok: true,
        gasStatus: getGasConfigStatus(),
        syncInfo: getLastSyncInfo(),
        spreadsheetId: pingResult.spreadsheetId || syncRes.spreadsheetId || '',
        spreadsheetUrl: pingResult.spreadsheetUrl || syncRes.spreadsheetUrl || '',
        timestamp: pingResult.timestamp || syncRes.syncedAt || new Date().toISOString(),
      });
    } catch (err) {
      console.error('Test GAS connection error:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal terhubung ke server Google Apps Script.',
      });
    }
  });

  app.post('/api/admin/sync-now', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const status = getGasConfigStatus();
      if (!status.configured) {
        const db = await loadDatabase(true);
        res.json({
          ok: true,
          mode: 'local',
          totalUsers: db.USERS.length,
          totalLogs: db.ACTIVITY_LOG.length,
          gasStatus: status,
          syncInfo: getLastSyncInfo(),
          syncedAt: new Date().toISOString(),
        });
        return;
      }
      const syncRes = await withDbLock(async () => syncDatabaseWithGas());
      res.json({
        ok: true,
        mode: 'google-apps-script',
        direction: syncRes.direction,
        totalUsers: syncRes.db.USERS.length,
        totalLogs: syncRes.db.ACTIVITY_LOG.length,
        spreadsheetId: syncRes.spreadsheetId,
        spreadsheetUrl: syncRes.spreadsheetUrl,
        syncedAt: syncRes.syncedAt,
        gasStatus: getGasConfigStatus(),
        syncInfo: getLastSyncInfo(),
      });
    } catch (err) {
      console.error('Manual sync error:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menyinkronkan data dengan Google Apps Script.',
      });
    }
  });

  app.get('/api/admin/gas-bundle', requireAuth, requireAdmin, (_req, res) => {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    const readGasFile = (filename: 'code.gs' | 'setup.gs'): string => {
      const candidates = [
        path.resolve(process.cwd(), 'gas', filename),
        path.resolve(moduleDir, '..', 'gas', filename),
        path.resolve(moduleDir, '..', '..', 'gas', filename),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return fs.readFileSync(candidate, 'utf8');
        }
      }
      return '';
    };
    const files: Record<string, string> = {
      'code.gs': readGasFile('code.gs'),
      'setup.gs': readGasFile('setup.gs'),
    };
    res.json({ files });
  });

  // Always return structured JSON on unexpected API errors instead of HTML 500
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Terjadi kesalahan pada server. Silakan coba lagi.' });
    }
  });

  return app;
}
