import type { GardenindDatabase } from '../types/gardenind.js';
import { isValidGasWebAppUrl, maskGasUrl } from './gardenindLogic.js';

export interface GasConfigStatus {
  configured: boolean;
  validUrl: boolean;
  hasSecret: boolean;
  maskedUrl: string;
}

export function getGasConfigStatus(): GasConfigStatus {
  const rawUrl = process.env.GAS_WEB_APP_URL?.trim() || '';
  const secret = process.env.GAS_API_SECRET?.trim() || '';
  const validUrl = isValidGasWebAppUrl(rawUrl);
  const hasSecret = secret.length > 0;
  return {
    configured: validUrl && hasSecret,
    validUrl,
    hasSecret,
    maskedUrl: validUrl ? maskGasUrl(rawUrl) : '',
  };
}

async function postToGas<T>(
  action: 'ping' | 'readAll' | 'writeAll',
  payload?: unknown,
): Promise<T> {
  const rawUrl = process.env.GAS_WEB_APP_URL?.trim() || '';
  const secret = process.env.GAS_API_SECRET?.trim() || '';

  if (!isValidGasWebAppUrl(rawUrl)) {
    throw new Error('GAS_WEB_APP_URL belum disetel atau bukan domain resmi script.google.com HTTPS.');
  }
  if (!secret) {
    throw new Error('GAS_API_SECRET belum disetel pada environment server.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(rawUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ secret, action, payload }),
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: { ok?: boolean; error?: string; data?: unknown } & Record<string, unknown>;
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string; data?: unknown } & Record<string, unknown>;
    } catch {
      throw new Error(
        'Respons Google Apps Script bukan JSON valid. Pastikan Deployment Web App diizinkan akses "Anyone" dan URL berakhir dengan /exec.',
      );
    }

    if (!response.ok || parsed.ok === false) {
      throw new Error(parsed.error || `Gagal menghubungi Apps Script (HTTP ${response.status}).`);
    }

    return parsed as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Koneksi ke Google Apps Script melebihi batas waktu (14 detik).');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function pingGasServer(): Promise<{
  ok: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  timestamp?: string;
}> {
  return postToGas('ping');
}

export async function readDbFromGas(): Promise<Partial<GardenindDatabase>> {
  const res = await postToGas<{ ok: boolean; data: Partial<GardenindDatabase> }>('readAll');
  return res.data || {};
}

export async function writeDbToGas(db: GardenindDatabase): Promise<void> {
  await postToGas<{ ok: boolean; syncedAt?: string }>('writeAll', db);
}
