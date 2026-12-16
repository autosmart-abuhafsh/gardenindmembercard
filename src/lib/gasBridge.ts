import fs from 'node:fs';
import path from 'node:path';
import type { GardenindDatabase } from '../types/gardenind.js';
import { isValidGasWebAppUrl, maskGasUrl, validateGasExecUrl } from './gardenindLogic.js';

const DATA_DIR = process.env.VERCEL
  ? '/tmp/gardenind-data'
  : path.resolve(process.cwd(), 'data');
const GAS_CONFIG_FILE = path.join(DATA_DIR, 'gas-config.json');

interface GasRuntimeConfig {
  webAppUrl: string;
  apiSecret: string;
  updatedAt: string;
}

export interface GasConfigStatus {
  configured: boolean;
  validUrl: boolean;
  hasSecret: boolean;
  maskedUrl: string;
  runtimeUrl: string;
  source: 'env' | 'runtime' | 'mixed' | 'none';
}

let runtimeConfigCache: GasRuntimeConfig | null | undefined = undefined;

function readRuntimeConfig(): GasRuntimeConfig | null {
  if (runtimeConfigCache !== undefined) return runtimeConfigCache;
  try {
    if (!fs.existsSync(GAS_CONFIG_FILE)) {
      runtimeConfigCache = null;
      return null;
    }
    const raw = fs.readFileSync(GAS_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<GasRuntimeConfig>;
    const normalized: GasRuntimeConfig = {
      webAppUrl: String(parsed.webAppUrl || '').trim(),
      apiSecret: String(parsed.apiSecret || '').trim(),
      updatedAt: String(parsed.updatedAt || ''),
    };
    runtimeConfigCache = normalized;
    return normalized;
  } catch {
    runtimeConfigCache = null;
    return null;
  }
}

function writeRuntimeConfig(config: GasRuntimeConfig): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const uniqueSuffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
  const tempFile = `${GAS_CONFIG_FILE}.${uniqueSuffix}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(config, null, 2), 'utf8');
  fs.renameSync(tempFile, GAS_CONFIG_FILE);
  runtimeConfigCache = config;
}

export function getEffectiveGasCredentials(): {
  webAppUrl: string;
  apiSecret: string;
  source: 'env' | 'runtime' | 'mixed' | 'none';
  runtimeUrl: string;
} {
  const runtime = readRuntimeConfig();
  const envUrl = process.env.GAS_WEB_APP_URL?.trim() || '';
  const envSecret = process.env.GAS_API_SECRET?.trim() || '';
  const rtUrl = runtime?.webAppUrl?.trim() || '';
  const rtSecret = runtime?.apiSecret?.trim() || '';

  const webAppUrl = rtUrl || envUrl;
  const apiSecret = rtSecret || envSecret;

  let source: 'env' | 'runtime' | 'mixed' | 'none' = 'none';
  const hasRt = Boolean(rtUrl || rtSecret);
  const hasEnv = Boolean(envUrl || envSecret);
  if (rtUrl && rtSecret) source = 'runtime';
  else if (hasRt && hasEnv) source = 'mixed';
  else if (hasRt) source = 'runtime';
  else if (hasEnv) source = 'env';

  return { webAppUrl, apiSecret, source, runtimeUrl: rtUrl };
}

export function saveGasRuntimeConfig(input: { webAppUrl?: string; apiSecret?: string }): GasConfigStatus {
  const current = readRuntimeConfig();
  const nextUrlRaw = input.webAppUrl !== undefined ? String(input.webAppUrl).trim() : (current?.webAppUrl || '');
  const nextSecret = input.apiSecret !== undefined && String(input.apiSecret).trim().length > 0
    ? String(input.apiSecret).trim()
    : (current?.apiSecret || '');

  if (nextUrlRaw) {
    const check = validateGasExecUrl(nextUrlRaw);
    if (!check.valid) {
      throw new Error(check.error || 'URL Web App Apps Script tidak valid.');
    }
    writeRuntimeConfig({
      webAppUrl: check.normalizedUrl,
      apiSecret: nextSecret,
      updatedAt: new Date().toISOString(),
    });
  } else {
    writeRuntimeConfig({
      webAppUrl: '',
      apiSecret: nextSecret,
      updatedAt: new Date().toISOString(),
    });
  }

  return getGasConfigStatus();
}

export function clearGasRuntimeConfig(): void {
  runtimeConfigCache = null;
  try {
    if (fs.existsSync(GAS_CONFIG_FILE)) {
      fs.unlinkSync(GAS_CONFIG_FILE);
    }
  } catch {
    // Ignore file cleanup errors
  }
}

export function getGasConfigStatus(): GasConfigStatus {
  const { webAppUrl, apiSecret, source, runtimeUrl } = getEffectiveGasCredentials();
  const validUrl = isValidGasWebAppUrl(webAppUrl);
  const hasSecret = apiSecret.length > 0;
  return {
    configured: validUrl,
    validUrl,
    hasSecret,
    maskedUrl: validUrl ? maskGasUrl(webAppUrl) : '',
    runtimeUrl: isValidGasWebAppUrl(runtimeUrl) ? runtimeUrl : '',
    source,
  };
}

async function postToGas<T>(
  action: 'ping' | 'readAll' | 'writeAll',
  payload?: unknown,
  override?: { webAppUrl?: string; apiSecret?: string },
): Promise<T> {
  const effective = getEffectiveGasCredentials();
  const rawUrl = (override?.webAppUrl !== undefined ? override.webAppUrl : effective.webAppUrl).trim();
  const secret = (override?.apiSecret !== undefined && override.apiSecret.trim()
    ? override.apiSecret
    : effective.apiSecret
  ).trim();

  const urlCheck = validateGasExecUrl(rawUrl);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.error || 'URL Web App Apps Script (/exec) belum disetel atau bukan domain resmi script.google.com HTTPS.');
  }
  const targetUrl = urlCheck.normalizedUrl;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const requestBody: Record<string, unknown> = { action, payload };
    if (secret) {
      requestBody.secret = secret;
    }

    const response = await fetch(targetUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: { ok?: boolean; error?: string; data?: unknown } & Record<string, unknown>;
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string; data?: unknown } & Record<string, unknown>;
    } catch {
      throw new Error(
        'Respons Google Apps Script bukan JSON valid. Pastikan Deployment Web App memakai "Execute as: Me" dan "Who has access: Anyone", lalu URL berakhiran /exec.',
      );
    }

    if (!response.ok || parsed.ok === false) {
      const remoteErr = String(parsed.error || '');
      if (remoteErr.includes('GAS_API_SECRET belum disetel')) {
        throw new Error(
          'Deployment Apps Script Anda masih menjalankan code.gs versi lama yang mewajibkan GAS_API_SECRET. Masuk ke Admin Dashboard (kosongkan URL dulu), buka Pengaturan -> salin code.gs terbaru -> tempel ke Apps Script -> Deploy > Manage deployments > Edit > pilih New version -> Deploy.',
        );
      }
      if (remoteErr.includes('Secret API tidak valid')) {
        throw new Error(
          'Apps Script menolak karena GAS_API_SECRET aktif di Script Properties Apps Script Anda. Hapus properti GAS_API_SECRET di Apps Script (atau samakan di Environment Server) lalu uji ulang.',
        );
      }
      throw new Error(remoteErr || `Gagal menghubungi Apps Script (HTTP ${response.status}).`);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Koneksi ke Google Apps Script melebihi batas waktu (20 detik).');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function pingGasServer(override?: {
  webAppUrl?: string;
  apiSecret?: string;
}): Promise<{
  ok: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  timestamp?: string;
}> {
  return postToGas('ping', undefined, override);
}

export async function readDbFromGas(): Promise<{
  data: Partial<GardenindDatabase>;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  timestamp?: string;
}> {
  const res = await postToGas<{
    ok: boolean;
    data: Partial<GardenindDatabase>;
    spreadsheetId?: string;
    spreadsheetUrl?: string;
    timestamp?: string;
  }>('readAll');
  return {
    data: res.data || {},
    spreadsheetId: res.spreadsheetId,
    spreadsheetUrl: res.spreadsheetUrl,
    timestamp: res.timestamp,
  };
}

export async function writeDbToGas(db: GardenindDatabase): Promise<{
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  syncedAt?: string;
}> {
  return postToGas<{
    ok: boolean;
    spreadsheetId?: string;
    spreadsheetUrl?: string;
    syncedAt?: string;
  }>('writeAll', db);
}
