import type {
  ActivityLogRecord,
  AnnouncementRecord,
  AuthSession,
  CategoryRecord,
  DashboardStats,
  PublicUser,
  SettingRecord,
  UrlLibraryRecord,
} from '../types/gardenind';

let activeToken: string | null = null;

export function setAuthToken(token: string | null): void {
  activeToken = token;
}

export function getAuthToken(): string | null {
  return activeToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const response = await fetch(url, { cache: 'no-store', ...options, headers });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const msg = typeof data.error === 'string' ? data.error : `Terjadi kesalahan (${response.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export interface GasBridgeStatus {
  configured: boolean;
  validUrl: boolean;
  hasSecret: boolean;
  maskedUrl: string;
  runtimeUrl?: string;
  source?: 'env' | 'runtime' | 'mixed' | 'none';
}

export interface SyncStatusInfo {
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  spreadsheetId: string;
  spreadsheetUrl: string;
}

export const api = {
  getPublicInfo: () =>
    apiFetch<{ businessName: string; tagline: string; ownerNames: string; whatsappContact: string }>('/api/public/info'),

  getAdminStatus: () =>
    apiFetch<{ configuredViaEnv: boolean; needsInitialSetup: boolean; mfaRequired?: boolean }>('/api/auth/admin/status'),

  verifyAdminMfa: (payload: { portalPasscode: string; portalPin: string }) =>
    apiFetch<{ ok: boolean; mfaToken: string; expiresAt: string; gasStatus?: GasBridgeStatus }>(
      '/api/auth/admin/mfa-verify',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  connectGasAfterMfa: (payload: { mfaToken: string; gasWebAppUrl: string }) =>
    apiFetch<{
      ok: boolean;
      connected: boolean;
      gasStatus: GasBridgeStatus;
      syncInfo: SyncStatusInfo;
      direction: string;
      totalUsers: number;
      totalLogs: number;
      spreadsheetId: string;
      spreadsheetUrl: string;
      timestamp: string;
    }>('/api/auth/admin/mfa-connect-gas', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  setupInitialAdmin: (payload: { adminId: string; fullName: string; password: string }) =>
    apiFetch<AuthSession>('/api/auth/admin/setup', { method: 'POST', body: JSON.stringify(payload) }),

  loginAdmin: (payload: {
    adminId: string;
    password: string;
    mfaToken: string;
    gasWebAppUrl?: string;
  }) =>
    apiFetch<AuthSession & { gasSync?: { connected: boolean; syncInfo?: SyncStatusInfo } }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginMember: (payload: { memberId: string; password: string }) =>
    apiFetch<AuthSession>('/api/auth/member/login', { method: 'POST', body: JSON.stringify(payload) }),

  getSession: () => apiFetch<{ user: PublicUser }>('/api/auth/session'),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Member endpoints
  getMemberDashboard: () =>
    apiFetch<{
      member: PublicUser;
      summary: { totalActiveUrls: number; totalActiveCategories: number; totalAnnouncements: number };
      categories: CategoryRecord[];
      urls: UrlLibraryRecord[];
      announcements: AnnouncementRecord[];
    }>('/api/member/dashboard'),

  changeMemberPassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiFetch<{ ok: boolean; message: string }>('/api/member/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin endpoints
  getAdminOverview: () =>
    apiFetch<{ stats: DashboardStats; recentLogs: ActivityLogRecord[] }>('/api/admin/overview'),

  getMembers: () => apiFetch<{ members: PublicUser[] }>('/api/admin/members'),
  getNextMemberId: () => apiFetch<{ nextId: string }>('/api/admin/members/next-id'),
  createMember: (payload: Record<string, unknown>) =>
    apiFetch<{ member: PublicUser }>('/api/admin/members', { method: 'POST', body: JSON.stringify(payload) }),
  updateMember: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ member: PublicUser }>(`/api/admin/members/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateMemberStatus: (id: string, status: string) =>
    apiFetch<{ member: PublicUser }>(`/api/admin/members/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ MEMBERSHIP_STATUS: status }),
    }),
  resetMemberPassword: (id: string, newPassword: string) =>
    apiFetch<{ ok: boolean; member: PublicUser }>(`/api/admin/members/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),
  deleteMember: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/members/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getUrls: () => apiFetch<{ urls: UrlLibraryRecord[] }>('/api/admin/urls'),
  createUrl: (payload: Record<string, unknown>) =>
    apiFetch<{ url: UrlLibraryRecord }>('/api/admin/urls', { method: 'POST', body: JSON.stringify(payload) }),
  updateUrl: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ url: UrlLibraryRecord }>(`/api/admin/urls/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteUrl: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/urls/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getCategories: () => apiFetch<{ categories: CategoryRecord[] }>('/api/admin/categories'),
  createCategory: (payload: Record<string, unknown>) =>
    apiFetch<{ category: CategoryRecord }>('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ category: CategoryRecord }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCategory: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getAnnouncements: () => apiFetch<{ announcements: AnnouncementRecord[] }>('/api/admin/announcements'),
  createAnnouncement: (payload: Record<string, unknown>) =>
    apiFetch<{ announcement: AnnouncementRecord }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAnnouncement: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ announcement: AnnouncementRecord }>(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteAnnouncement: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getSettings: () =>
    apiFetch<{
      settings: SettingRecord[];
      logs: ActivityLogRecord[];
      gasStatus?: GasBridgeStatus;
      syncInfo?: SyncStatusInfo;
    }>('/api/admin/settings'),
  updateSettings: (settings: Array<{ SETTING_KEY: string; SETTING_VALUE: string }>) =>
    apiFetch<{ settings: SettingRecord[] }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    }),
  runSafeMigration: () =>
    apiFetch<{ ok: boolean; preservedUsers: number; addedCategories: number; addedSettings: number }>(
      '/api/admin/safe-migrate',
      { method: 'POST' },
    ),
  saveGasConfig: (payload: { gasWebAppUrl: string; gasApiSecret?: string }) =>
    apiFetch<{
      ok: boolean;
      gasStatus: GasBridgeStatus;
      syncInfo: SyncStatusInfo;
      direction: string;
      spreadsheetId: string;
      spreadsheetUrl: string;
      timestamp: string;
    }>('/api/admin/gas-config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  testGasConnection: (payload?: { gasWebAppUrl?: string; gasApiSecret?: string }) =>
    apiFetch<{
      ok: boolean;
      gasStatus?: GasBridgeStatus;
      syncInfo?: SyncStatusInfo;
      spreadsheetId: string;
      spreadsheetUrl: string;
      timestamp: string;
    }>('/api/admin/test-gas', {
      method: 'POST',
      body: payload ? JSON.stringify(payload) : undefined,
    }),
  syncGasNow: () =>
    apiFetch<{
      ok: boolean;
      mode: 'local' | 'google-apps-script';
      direction?: string;
      totalUsers: number;
      totalLogs: number;
      spreadsheetId?: string;
      spreadsheetUrl?: string;
      syncedAt: string;
      gasStatus: GasBridgeStatus;
      syncInfo: SyncStatusInfo;
    }>('/api/admin/sync-now', { method: 'POST' }),
  getGasBundle: () => apiFetch<{ files: Record<string, string> }>('/api/admin/gas-bundle'),

  // Admin accounts management (Pengelola)
  getAdmins: () => apiFetch<{ admins: PublicUser[] }>('/api/admin/admins'),
  createAdmin: (payload: {
    MEMBER_ID: string;
    FULL_NAME: string;
    PASSWORD: string;
    WHATSAPP?: string;
    ADMIN_NOTE?: string;
    MEMBERSHIP_STATUS?: 'ACTIVE' | 'INACTIVE';
  }) => apiFetch<{ admin: PublicUser }>('/api/admin/admins', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdmin: (
    id: string,
    payload: {
      MEMBER_ID: string;
      FULL_NAME: string;
      WHATSAPP?: string;
      ADMIN_NOTE?: string;
      MEMBERSHIP_STATUS?: 'ACTIVE' | 'INACTIVE';
    },
  ) =>
    apiFetch<{ admin: PublicUser }>(`/api/admin/admins/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetAdminPassword: (id: string, newPassword: string) =>
    apiFetch<{ ok: boolean; admin: PublicUser }>(`/api/admin/admins/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),
  deleteAdmin: (id: string) =>
    apiFetch<{ ok: boolean; deletedAdminId: string }>(`/api/admin/admins/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

