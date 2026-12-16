import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDashboardStats,
  computeEffectiveMemberStatus,
  DEFAULT_CATEGORIES,
  filterAndSortUrls,
  generateNextMemberId,
  isValidHttpUrl,
  safeMigrateDatabase,
} from './gardenindLogic';
import type { GardenindDatabase, UrlLibraryRecord, UserRecord } from '../types/gardenind';

test('generateNextMemberId increments sequentially and prevents duplicates after gaps', () => {
  assert.equal(generateNextMemberId([]), 'GDI-2026-0001');
  assert.equal(generateNextMemberId(['GDI-2026-0001', 'GDI-2026-0002']), 'GDI-2026-0003');
  assert.equal(generateNextMemberId(['GDI-2026-0001', 'GDI-2026-0005']), 'GDI-2026-0006');
  assert.equal(generateNextMemberId(['GDI-2025-0099'], 2026), 'GDI-2026-0001');
});

test('isValidHttpUrl allows only http and https protocols', () => {
  assert.equal(isValidHttpUrl('https://gardenind.id/katalog'), true);
  assert.equal(isValidHttpUrl('http://example.com/form'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isValidHttpUrl('not-a-url'), false);
  assert.equal(isValidHttpUrl(''), false);
});

test('computeEffectiveMemberStatus marks expired dates as EXPIRED and leaves blank expiry as ACTIVE', () => {
  const now = new Date('2026-12-09T10:00:00Z');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'ACTIVE', EXPIRY_DATE: '' }, now), 'ACTIVE');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'ACTIVE', EXPIRY_DATE: '2026-12-31' }, now), 'ACTIVE');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'ACTIVE', EXPIRY_DATE: '2026-12-01' }, now), 'EXPIRED');
  assert.equal(computeEffectiveMemberStatus({ MEMBERSHIP_STATUS: 'INACTIVE', EXPIRY_DATE: '' }, now), 'INACTIVE');
});

test('filterAndSortUrls filters by active status, category, and search query', () => {
  const urls: UrlLibraryRecord[] = [
    {
      URL_ID: 'URL-001',
      TITLE: 'Katalog Produk Gardenind',
      CATEGORY_ID: 'CAT-001',
      SHORT_DESCRIPTION: 'Produk pupuk dan perawatan.',
      FULL_DESCRIPTION: 'Detail lengkap.',
      DESTINATION_URL: 'https://gardenind.id/katalog',
      PREVIEW_URL: '',
      COVER_IMAGE: '',
      ICON: 'Package',
      PUBLICATION_STATUS: 'ACTIVE',
      DISPLAY_ORDER: 2,
      CREATED_AT: '2026-12-01T00:00:00Z',
      UPDATED_AT: '2026-12-01T00:00:00Z',
    },
    {
      URL_ID: 'URL-002',
      TITLE: 'Panduan Porang Draft',
      CATEGORY_ID: 'CAT-007',
      SHORT_DESCRIPTION: 'Draft internal.',
      FULL_DESCRIPTION: 'Belum rilis.',
      DESTINATION_URL: 'https://gardenind.id/porang',
      PREVIEW_URL: '',
      COVER_IMAGE: '',
      ICON: 'Leaf',
      PUBLICATION_STATUS: 'DRAFT',
      DISPLAY_ORDER: 1,
      CREATED_AT: '2026-12-05T00:00:00Z',
      UPDATED_AT: '2026-12-05T00:00:00Z',
    },
    {
      URL_ID: 'URL-003',
      TITLE: 'Racik Pupuk Lombok Besar',
      CATEGORY_ID: 'CAT-009',
      SHORT_DESCRIPTION: 'Solusi daun keriting lombok.',
      FULL_DESCRIPTION: 'Detail racikan.',
      DESTINATION_URL: 'https://gardenind.id/lombok',
      PREVIEW_URL: '',
      COVER_IMAGE: '',
      ICON: 'Flame',
      PUBLICATION_STATUS: 'ACTIVE',
      DISPLAY_ORDER: 1,
      CREATED_AT: '2026-12-03T00:00:00Z',
      UPDATED_AT: '2026-12-03T00:00:00Z',
    },
  ];

  const activeOnly = filterAndSortUrls(urls, { onlyActive: true, sortBy: 'order' });
  assert.equal(activeOnly.length, 2);
  assert.equal(activeOnly[0].URL_ID, 'URL-003');

  const searchLombok = filterAndSortUrls(urls, { search: 'lombok', onlyActive: true });
  assert.equal(searchLombok.length, 1);
  assert.equal(searchLombok[0].URL_ID, 'URL-003');

  const adminAll = filterAndSortUrls(urls, { onlyActive: false });
  assert.equal(adminAll.length, 3);
});

test('safeMigrateDatabase preserves existing members and passwords without duplication', () => {
  const existingUser: UserRecord = {
    ID: 'USR-001',
    MEMBER_ID: 'GDI-2026-0001',
    FULL_NAME: 'Budi Santoso',
    PASSWORD_HASH: 'existing-hash',
    PASSWORD_SALT: 'existing-salt',
    WHATSAPP: '08123456789',
    ADDRESS: 'Jl. Melati No. 5',
    CITY: 'Malang',
    USER_ROLE: 'MEMBER',
    MEMBERSHIP_STATUS: 'ACTIVE',
    JOIN_DATE: '2026-01-15',
    EXPIRY_DATE: '',
    ADMIN_NOTE: 'Pelanggan setia',
    LAST_LOGIN: '',
    CREATED_AT: '2026-01-15T00:00:00Z',
    UPDATED_AT: '2026-01-15T00:00:00Z',
  };

  const partialDb: Partial<GardenindDatabase> = {
    USERS: [existingUser],
    CATEGORIES: [],
  };

  const firstRun = safeMigrateDatabase(partialDb, '2026-12-09T00:00:00Z');
  assert.equal(firstRun.db.USERS.length, 1);
  assert.equal(firstRun.db.USERS[0].PASSWORD_HASH, 'existing-hash');
  assert.equal(firstRun.addedCategories, DEFAULT_CATEGORIES.length);
  assert.equal(firstRun.db.CATEGORIES.length, 13);

  const secondRun = safeMigrateDatabase(firstRun.db, '2026-12-09T01:00:00Z');
  assert.equal(secondRun.db.USERS.length, 1);
  assert.equal(secondRun.addedCategories, 0);
  assert.equal(secondRun.addedSettings, 0);
  assert.equal(secondRun.db.CATEGORIES.length, 13);
});

test('computeDashboardStats tallies member statuses and library counts accurately', () => {
  const users: UserRecord[] = [
    { ID: 'A', MEMBER_ID: 'ADMIN-01', FULL_NAME: 'Admin', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'ADMIN', MEMBERSHIP_STATUS: 'ACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
    { ID: '1', MEMBER_ID: 'GDI-2026-0001', FULL_NAME: 'M1', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'MEMBER', MEMBERSHIP_STATUS: 'ACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
    { ID: '2', MEMBER_ID: 'GDI-2026-0002', FULL_NAME: 'M2', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'MEMBER', MEMBERSHIP_STATUS: 'INACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
    { ID: '3', MEMBER_ID: 'GDI-2026-0003', FULL_NAME: 'M3', PASSWORD_HASH: 'h', PASSWORD_SALT: 's', WHATSAPP: '', ADDRESS: '', CITY: '', USER_ROLE: 'MEMBER', MEMBERSHIP_STATUS: 'ACTIVE', JOIN_DATE: '2026-01-01', EXPIRY_DATE: '2026-02-01', ADMIN_NOTE: '', LAST_LOGIN: '', CREATED_AT: '', UPDATED_AT: '' },
  ];
  const stats = computeDashboardStats(users, [], [], 2, new Date('2026-12-09T00:00:00Z'));
  assert.equal(stats.totalMembers, 3);
  assert.equal(stats.activeMembers, 1);
  assert.equal(stats.inactiveMembers, 1);
  assert.equal(stats.expiredMembers, 1);
  assert.equal(stats.activeAnnouncements, 2);
});

import { isValidGasWebAppUrl, maskGasUrl } from './gardenindLogic';

test('isValidGasWebAppUrl enforces HTTPS and official Google Apps Script hostnames only', () => {
  assert.equal(
    isValidGasWebAppUrl('https://script.google.com/macros/s/AKfycbx1234567890/exec'),
    true,
  );
  assert.equal(
    isValidGasWebAppUrl('https://script.googleusercontent.com/macros/echo?user_content_key=abc'),
    true,
  );
  assert.equal(isValidGasWebAppUrl('http://script.google.com/macros/s/AKfy/exec'), false);
  assert.equal(isValidGasWebAppUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isValidGasWebAppUrl('https://evil.example.com/macros/s/abc/exec'), false);
  assert.equal(isValidGasWebAppUrl(''), false);

  const masked = maskGasUrl('https://script.google.com/macros/s/AKfycbx9876543210/exec');
  assert.equal(masked, 'https://script.google.com/macros/s/AKfycb•••••/exec');
});

test('safeMigrateDatabase upgrades legacy AI cover image paths to real photography assets', () => {
  const migrated = safeMigrateDatabase({
    URL_LIBRARY: [
      {
        URL_ID: 'URL-001',
        TITLE: 'Lombok Besar',
        CATEGORY_ID: 'CAT-009',
        SHORT_DESCRIPTION: 'Cabai merah besar',
        FULL_DESCRIPTION: 'Cabai merah besar',
        DESTINATION_URL: 'https://gardenind.example.com/lombok',
        PREVIEW_URL: '',
        COVER_IMAGE: '/src/assets/images/cover_lombok_sayuran_1796825636848.jpg',
        ICON: 'Flame',
        PUBLICATION_STATUS: 'ACTIVE',
        DISPLAY_ORDER: 1,
        CREATED_AT: '2026-12-01T00:00:00Z',
        UPDATED_AT: '2026-12-01T00:00:00Z',
      },
    ],
  });
  assert.equal(
    migrated.db.URL_LIBRARY[0].COVER_IMAGE,
    '/src/assets/images/cover_lombok_besar_real.jpg',
  );
});

import { canDeactivateOrDeleteAdmin, isValidAdminId, normalizeAdminId, validateMfaInputFormat } from './gardenindLogic';

test('isValidAdminId validates allowed admin ID characters and length including primary admin', () => {
  assert.equal(isValidAdminId('admin'), true);
  assert.equal(isValidAdminId('ADMIN-GDI-01'), true);
  assert.equal(isValidAdminId('agus_admin02'), true);
  assert.equal(isValidAdminId('ADM'), false);
  assert.equal(isValidAdminId('ADMIN SPASI'), false);
  assert.equal(isValidAdminId('ADMIN@123'), false);
  assert.equal(isValidAdminId(''), false);
});

test('normalizeAdminId matches admin usernames case-insensitively', () => {
  assert.equal(normalizeAdminId('admin'), 'admin');
  assert.equal(normalizeAdminId('  ADMIN  '), 'admin');
  assert.equal(normalizeAdminId('Admin'), 'admin');
});

test('validateMfaInputFormat requires passcode and numeric PIN of 4 to 12 digits', () => {
  assert.equal(validateMfaInputFormat('292802', '292802').valid, true);
  assert.equal(validateMfaInputFormat('', '292802').valid, false);
  assert.equal(validateMfaInputFormat('292802', '').valid, false);
  assert.equal(validateMfaInputFormat('292802', 'abc123').valid, false);
  assert.equal(validateMfaInputFormat('292802', '123').valid, false);
});

test('canDeactivateOrDeleteAdmin blocks self-removal, ENV-ADMIN, and removing the last active admin', () => {
  const twoAdmins = [
    { ID: 'USR-ADMIN-01', MEMBERSHIP_STATUS: 'ACTIVE' as const },
    { ID: 'USR-ADMIN-02', MEMBERSHIP_STATUS: 'ACTIVE' as const },
  ];
  assert.equal(canDeactivateOrDeleteAdmin(twoAdmins, 'USR-ADMIN-01', 'USR-ADMIN-01').allowed, false);
  assert.equal(canDeactivateOrDeleteAdmin(twoAdmins, 'ENV-ADMIN', 'USR-ADMIN-01').allowed, false);
  assert.equal(canDeactivateOrDeleteAdmin(twoAdmins, 'USR-ADMIN-02', 'USR-ADMIN-01').allowed, true);

  const oneActiveOneInactive = [
    { ID: 'USR-ADMIN-01', MEMBERSHIP_STATUS: 'INACTIVE' as const },
    { ID: 'USR-ADMIN-02', MEMBERSHIP_STATUS: 'ACTIVE' as const },
  ];
  assert.equal(canDeactivateOrDeleteAdmin(oneActiveOneInactive, 'USR-ADMIN-02', 'USR-ADMIN-01', false).allowed, false);
  assert.equal(canDeactivateOrDeleteAdmin(oneActiveOneInactive, 'USR-ADMIN-02', 'USR-ADMIN-01', true).allowed, true);
});

import { ensurePrimaryAdminInDb, getConfiguredAdminDefaults } from './dbStore';
import { signMfaToken, signSessionToken, verifyMfaToken, verifyPassword, verifySessionToken } from './authCrypto';

test('ensurePrimaryAdminInDb establishes admin / indahnilasaribatu even on legacy databases with ADMIN-GDI-01', () => {
  const defaults = getConfiguredAdminDefaults();
  assert.equal(defaults.username, 'admin');
  assert.equal(defaults.password, 'indahnilasaribatu');

  const legacyDb: GardenindDatabase = {
    USERS: [
      {
        ID: 'USR-ADMIN-01',
        MEMBER_ID: 'ADMIN-GDI-01',
        FULL_NAME: 'Legacy Admin',
        PASSWORD_HASH: 'oldhash',
        PASSWORD_SALT: 'oldsalt',
        WHATSAPP: '',
        ADDRESS: '',
        CITY: '',
        USER_ROLE: 'ADMIN',
        MEMBERSHIP_STATUS: 'ACTIVE',
        JOIN_DATE: '2026-01-01',
        EXPIRY_DATE: '',
        ADMIN_NOTE: '',
        LAST_LOGIN: '',
        CREATED_AT: '2026-01-01T00:00:00Z',
        UPDATED_AT: '2026-01-01T00:00:00Z',
      },
    ],
    URL_LIBRARY: [],
    CATEGORIES: [],
    ANNOUNCEMENTS: [],
    ACTIVITY_LOG: [],
    SETTINGS: [],
  };

  const changed = ensurePrimaryAdminInDb(legacyDb);
  assert.equal(changed, true);

  const primary = legacyDb.USERS.find((u) => u.USER_ROLE === 'ADMIN' && u.MEMBER_ID === 'admin');
  assert.ok(primary, 'Primary admin account must exist');
  assert.equal(primary.MEMBERSHIP_STATUS, 'ACTIVE');
  assert.equal(verifyPassword('indahnilasaribatu', primary.PASSWORD_HASH, primary.PASSWORD_SALT), true);
  assert.equal(verifyPassword('wrong-password', primary.PASSWORD_HASH, primary.PASSWORD_SALT), false);
});

test('authCrypto signs and verifies MFA and session tokens deterministically under Vercel env vars', () => {
  const prevVercel = process.env.VERCEL;
  const prevProj = process.env.VERCEL_PROJECT_ID;
  const prevDep = process.env.VERCEL_DEPLOYMENT_ID;
  const prevSession = process.env.SESSION_SECRET;
  const prevGas = process.env.GAS_API_SECRET;
  try {
    delete process.env.SESSION_SECRET;
    delete process.env.GAS_API_SECRET;
    process.env.VERCEL = '1';
    process.env.VERCEL_PROJECT_ID = 'prj_test_gardenind';
    process.env.VERCEL_DEPLOYMENT_ID = 'dpl_test_v2';

    const mfa = signMfaToken();
    assert.equal(verifyMfaToken(mfa.token), true);
    assert.equal(verifyMfaToken(`${mfa.token}tampered`), false);

    const token = signSessionToken({
      uid: 'USR-ADMIN-01',
      memberId: 'admin',
      role: 'ADMIN',
      exp: Date.now() + 60_000,
    });
    const decoded = verifySessionToken(token);
    assert.ok(decoded);
    assert.equal(decoded.memberId, 'admin');
    assert.equal(decoded.role, 'ADMIN');
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevProj === undefined) delete process.env.VERCEL_PROJECT_ID;
    else process.env.VERCEL_PROJECT_ID = prevProj;
    if (prevDep === undefined) delete process.env.VERCEL_DEPLOYMENT_ID;
    else process.env.VERCEL_DEPLOYMENT_ID = prevDep;
    if (prevSession === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSession;
    if (prevGas === undefined) delete process.env.GAS_API_SECRET;
    else process.env.GAS_API_SECRET = prevGas;
  }
});

import { isRemoteDatabaseEmpty, mergeDatabaseForInitialSync, validateGasExecUrl } from './gardenindLogic';

test('validateGasExecUrl accepts valid /exec URLs (with or without https://) and rejects /dev or untrusted hosts', () => {
  const ok = validateGasExecUrl('  https://script.google.com/macros/s/AKfycbx123456/exec  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedUrl, 'https://script.google.com/macros/s/AKfycbx123456/exec');

  const noScheme = validateGasExecUrl('script.google.com/macros/s/AKfycbyy2dZ9GSIiqIhFaI140cjvY1cer/exec');
  assert.equal(noScheme.valid, true);
  assert.equal(noScheme.normalizedUrl, 'https://script.google.com/macros/s/AKfycbyy2dZ9GSIiqIhFaI140cjvY1cer/exec');

  const devErr = validateGasExecUrl('https://script.google.com/macros/s/AKfycbx123456/dev');
  assert.equal(devErr.valid, false);
  assert.match(devErr.error || '', /\/exec/);

  const evilErr = validateGasExecUrl('https://evil.example.com/macros/s/abc/exec');
  assert.equal(evilErr.valid, false);

  const emptyErr = validateGasExecUrl('');
  assert.equal(emptyErr.valid, false);
});

test('mergeDatabaseForInitialSync pushes local DB when remote Sheets is empty and pulls remote when populated', () => {
  const baseLocal = safeMigrateDatabase({
    USERS: [
      {
        ID: 'USR-0001',
        MEMBER_ID: 'GDI-2026-0001',
        FULL_NAME: 'Lokal Member',
        PASSWORD_HASH: 'h',
        PASSWORD_SALT: 's',
        WHATSAPP: '0812',
        ADDRESS: 'Batu',
        CITY: 'Batu',
        USER_ROLE: 'MEMBER',
        MEMBERSHIP_STATUS: 'ACTIVE',
        JOIN_DATE: '2026-12-01',
        EXPIRY_DATE: '',
        ADMIN_NOTE: '',
        LAST_LOGIN: '',
        CREATED_AT: '2026-12-01T00:00:00Z',
        UPDATED_AT: '2026-12-01T00:00:00Z',
      },
    ],
  }).db;

  assert.equal(isRemoteDatabaseEmpty({ USERS: [], URL_LIBRARY: [], CATEGORIES: DEFAULT_CATEGORIES.map((c) => ({ ...c, STATUS: 'ACTIVE' as const, CREATED_AT: '' })) }), true);

  const pushed = mergeDatabaseForInitialSync(baseLocal, { USERS: [], URL_LIBRARY: [] });
  assert.equal(pushed.direction, 'pushed_local_to_remote');
  assert.equal(pushed.needsRemoteWrite, true);
  assert.equal(pushed.db.USERS[0].FULL_NAME, 'Lokal Member');

  const pulled = mergeDatabaseForInitialSync(baseLocal, {
    USERS: [
      {
        ...baseLocal.USERS[0],
        ID: 'USR-0002',
        MEMBER_ID: 'GDI-2026-0002',
        FULL_NAME: 'Remote Member',
      },
    ],
  });
  assert.equal(pulled.direction, 'pulled_remote');
  assert.equal(pulled.db.USERS[0].FULL_NAME, 'Remote Member');
});

import { clearGasRuntimeConfig, getGasConfigStatus, saveGasRuntimeConfig } from './gasBridge';

test('gasBridge reports configured status from valid /exec URL even without GAS_API_SECRET', () => {
  const prevUrl = process.env.GAS_WEB_APP_URL;
  const prevSecret = process.env.GAS_API_SECRET;
  try {
    delete process.env.GAS_WEB_APP_URL;
    delete process.env.GAS_API_SECRET;
    clearGasRuntimeConfig();

    const emptyStatus = getGasConfigStatus();
    assert.equal(emptyStatus.configured, false);

    const saved = saveGasRuntimeConfig({
      webAppUrl: 'https://script.google.com/macros/s/AKfycbyDirectExecTest12345/exec',
    });
    assert.equal(saved.validUrl, true);
    assert.equal(saved.configured, true);
    assert.equal(saved.hasSecret, false);
    assert.equal(saved.source, 'runtime');
  } finally {
    clearGasRuntimeConfig();
    if (prevUrl === undefined) delete process.env.GAS_WEB_APP_URL;
    else process.env.GAS_WEB_APP_URL = prevUrl;
    if (prevSecret === undefined) delete process.env.GAS_API_SECRET;
    else process.env.GAS_API_SECRET = prevSecret;
  }
});

