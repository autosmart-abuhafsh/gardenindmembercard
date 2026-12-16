/**
 * GARDENIND MEMBER HUB — setup.gs
 * Inisialisasi Database Google Sheets & Safe Migration
 * Patuhi aturan Safe Migration: tidak pernah menghapus data lama atau menimpa password.
 */

var SHEET_SCHEMAS = {
  USERS: [
    'ID', 'MEMBER_ID', 'FULL_NAME', 'PASSWORD_HASH', 'PASSWORD_SALT',
    'WHATSAPP', 'ADDRESS', 'CITY', 'USER_ROLE', 'MEMBERSHIP_STATUS',
    'JOIN_DATE', 'EXPIRY_DATE', 'ADMIN_NOTE', 'LAST_LOGIN', 'CREATED_AT', 'UPDATED_AT'
  ],
  URL_LIBRARY: [
    'URL_ID', 'TITLE', 'CATEGORY_ID', 'SHORT_DESCRIPTION', 'FULL_DESCRIPTION',
    'DESTINATION_URL', 'PREVIEW_URL', 'COVER_IMAGE', 'ICON', 'PUBLICATION_STATUS',
    'DISPLAY_ORDER', 'CREATED_AT', 'UPDATED_AT'
  ],
  CATEGORIES: [
    'CATEGORY_ID', 'CATEGORY_NAME', 'CATEGORY_DESCRIPTION', 'ICON',
    'STATUS', 'DISPLAY_ORDER', 'CREATED_AT'
  ],
  ANNOUNCEMENTS: [
    'ANNOUNCEMENT_ID', 'TITLE', 'CONTENT', 'PUBLICATION_DATE',
    'STATUS', 'CREATED_AT', 'UPDATED_AT'
  ],
  ACTIVITY_LOG: [
    'LOG_ID', 'USER_ID', 'MEMBER_ID', 'ACTIVITY_TYPE',
    'ACTIVITY_DETAIL', 'TARGET_ID', 'TIMESTAMP'
  ],
  SETTINGS: [
    'SETTING_KEY', 'SETTING_VALUE', 'DESCRIPTION', 'UPDATED_AT'
  ]
};

var DEFAULT_CATEGORIES_GAS = [
  ['CAT-001', 'Katalog Produk', 'Katalog produk pupuk dan perlengkapan taman Gardenind.', 'package', 'ACTIVE', 1],
  ['CAT-002', 'Informasi Pupuk', 'Panduan dosis, kandungan unsur hara, dan informasi pupuk.', 'flask', 'ACTIVE', 2],
  ['CAT-003', 'Jasa Racik Pupuk', 'Layanan peracikan pupuk khusus sesuai kondisi tanaman.', 'beaker', 'ACTIVE', 3],
  ['CAT-004', 'Konsultasi Tanaman', 'Pendampingan dan konsultasi masalah perawatan tanaman.', 'message', 'ACTIVE', 4],
  ['CAT-005', 'Jasa Pembibitan', 'Layanan pembibitan profesional untuk berbagai komoditas.', 'sprout', 'ACTIVE', 5],
  ['CAT-006', 'Bunga Hias', 'Perawatan, nutrisi, dan koleksi tanaman bunga hias.', 'flower', 'ACTIVE', 6],
  ['CAT-007', 'Tanaman Porang', 'Panduan budidaya dan pemupukan intensif tanaman porang.', 'leaf', 'ACTIVE', 7],
  ['CAT-008', 'Tanaman Sayuran', 'Nutrisi dan perawatan optimal untuk sayuran daun dan buah.', 'carrot', 'ACTIVE', 8],
  ['CAT-009', 'Spesialis Lombok Besar', 'Program nutrisi dan penanganan khusus tanaman cabai/lombok besar.', 'flame', 'ACTIVE', 9],
  ['CAT-010', 'Formulir Pemesanan', 'Formulir pemesanan pupuk, racikan khusus, dan bibit.', 'clipboard', 'ACTIVE', 10],
  ['CAT-011', 'Panduan Tanaman', 'Artikel praktis dan SOP pemeliharaan kebun pelanggan.', 'book', 'ACTIVE', 11],
  ['CAT-012', 'Informasi Pelanggan', 'Info jadwal layanan, pengiriman, dan keuntungan anggota.', 'info', 'ACTIVE', 12],
  ['CAT-013', 'Lainnya', 'Tautan dan sumber informasi pendukung lainnya.', 'folder', 'ACTIVE', 13]
];

var DEFAULT_SETTINGS_GAS = [
  ['BUSINESS_NAME', 'Gardenind — Garden Flower Indah', 'Nama resmi usaha pada portal dan kartu member.'],
  ['BUSINESS_TAGLINE', 'Your Trusted Gardening Partner.', 'Slogan resmi Gardenind Member Hub.'],
  ['OWNER_NAMES', 'Indah Nilasari, S.Pd. & Agus Supaat, S.Pd.', 'Nama pemilik dan pengelola Gardenind.'],
  ['SESSION_EXPIRY_HOURS', '24', 'Masa berlaku sesi login (jam).'],
  ['WHATSAPP_CONTACT', '6281200000000', 'Nomor WhatsApp layanan pelanggan Gardenind.']
];

function getOrCreateSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var ssId = props.getProperty('SPREADSHEET_ID');
  if (ssId) {
    try {
      return SpreadsheetApp.openById(ssId);
    } catch (e) {
      // Fallback jika ID tidak valid
    }
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    props.setProperty('SPREADSHEET_ID', active.getId());
    return active;
  }
  var created = SpreadsheetApp.create('GARDENIND_MEMBER_HUB_DB');
  props.setProperty('SPREADSHEET_ID', created.getId());
  return created;
}

function ensureSheetAndHeaders_(ss, sheetName, requiredHeaders) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  var currentHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var missing = [];
  for (var i = 0; i < requiredHeaders.length; i++) {
    if (currentHeaders.indexOf(requiredHeaders[i]) === -1) {
      missing.push(requiredHeaders[i]);
    }
  }
  if (missing.length > 0) {
    sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  }
  return sheet;
}

function setupGardenindDatabase() {
  return runSafeSetup();
}

function runSafeSetup() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = getOrCreateSpreadsheet_();
    var nowIso = new Date().toISOString();

    var sheetNames = Object.keys(SHEET_SCHEMAS);
    for (var i = 0; i < sheetNames.length; i++) {
      ensureSheetAndHeaders_(ss, sheetNames[i], SHEET_SCHEMAS[sheetNames[i]]);
    }

    // Seed kategori default tanpa duplikasi
    var catSheet = ss.getSheetByName('CATEGORIES');
    var catData = catSheet.getDataRange().getValues();
    var existingCatIds = {};
    for (var r = 1; r < catData.length; r++) {
      if (catData[r][0]) existingCatIds[String(catData[r][0])] = true;
    }
    for (var c = 0; c < DEFAULT_CATEGORIES_GAS.length; c++) {
      var cat = DEFAULT_CATEGORIES_GAS[c];
      if (!existingCatIds[cat[0]]) {
        catSheet.appendRow([cat[0], cat[1], cat[2], cat[3], cat[4], cat[5], nowIso]);
      }
    }

    // Seed pengaturan default tanpa menimpa nilai lama
    var setSheet = ss.getSheetByName('SETTINGS');
    var setData = setSheet.getDataRange().getValues();
    var existingKeys = {};
    for (var s = 1; s < setData.length; s++) {
      if (setData[s][0]) existingKeys[String(setData[s][0])] = true;
    }
    for (var k = 0; k < DEFAULT_SETTINGS_GAS.length; k++) {
      var st = DEFAULT_SETTINGS_GAS[k];
      if (!existingKeys[st[0]]) {
        setSheet.appendRow([st[0], st[1], st[2], nowIso]);
      }
    }

    return {
      ok: true,
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      message: 'Safe setup selesai tanpa menghapus atau menimpa data lama.'
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Jalankan fungsi ini satu kali dari Editor Apps Script (atau via UI Setup Admin Pertama)
 * dengan menyetel Script Property INITIAL_ADMIN_PASSCODE terlebih dahulu.
 */
function configureInitialAdmin(adminId, fullName, plainPassword) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    runSafeSetup();
    var ss = getOrCreateSpreadsheet_();
    var userSheet = ss.getSheetByName('USERS');
    var rows = userSheet.getDataRange().getValues();
    var headers = rows[0];
    var roleIdx = headers.indexOf('USER_ROLE');
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][roleIdx]).toUpperCase() === 'ADMIN') {
        throw new Error('Akun Admin sudah tersedia. Safe Migration melarang penimpaan Admin.');
      }
    }

    var props = PropertiesService.getScriptProperties();
    var pwd = plainPassword || props.getProperty('INITIAL_ADMIN_PASSCODE');
    if (!pwd || String(pwd).length < 6) {
      throw new Error('Password Admin minimal 6 karakter.');
    }

    var salt = Utilities.getUuid().replace(/-/g, '');
    var hash = computePasswordHashGas_(String(pwd), salt);
    var nowIso = new Date().toISOString();
    var finalAdminId = String(adminId || 'admin').trim();

    userSheet.appendRow([
      'USR-ADMIN-01', finalAdminId, String(fullName || 'Indah Nilasari, S.Pd.'),
      hash, salt, '', 'Garden Flower Indah', 'Indonesia',
      'ADMIN', 'ACTIVE', nowIso.slice(0, 10), '', 'Admin utama Gardenind', '', nowIso, nowIso
    ]);

    return { ok: true, adminId: finalAdminId };
  } finally {
    lock.releaseLock();
  }
}
