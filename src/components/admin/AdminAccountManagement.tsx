import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  PauseCircle,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import type { PublicUser } from '../../types/gardenind';

interface AdminAccountManagementProps {
  admins: PublicUser[];
  currentAdmin: PublicUser;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]';

export const AdminAccountManagement: React.FC<AdminAccountManagementProps> = ({
  admins,
  currentAdmin,
  onRefresh,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<PublicUser | null>(null);

  const [adminId, setAdminId] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [whatsapp, setWhatsapp] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [submitting, setSubmitting] = useState(false);

  const [passwordModalAdmin, setPasswordModalAdmin] = useState<PublicUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PublicUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const suggestNextAdminId = () => {
    let maxNum = 0;
    for (const a of admins) {
      const m = a.MEMBER_ID.toUpperCase().match(/^ADMIN-GDI-(\d+)$/);
      if (m) {
        const n = Number.parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    return `ADMIN-GDI-${String(maxNum + 1).padStart(2, '0')}`;
  };

  const openCreateModal = () => {
    setEditingAdmin(null);
    setAdminId(suggestNextAdminId());
    setFullName('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setWhatsapp('');
    setAdminNote('');
    setStatus('ACTIVE');
    setFormOpen(true);
  };

  const openEditModal = (item: PublicUser) => {
    setEditingAdmin(item);
    setAdminId(item.MEMBER_ID);
    setFullName(item.FULL_NAME);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setWhatsapp(item.WHATSAPP || '');
    setAdminNote(item.ADMIN_NOTE || '');
    setStatus(item.MEMBERSHIP_STATUS === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
    setFormOpen(true);
  };

  const openPasswordModal = (item: PublicUser) => {
    setPasswordModalAdmin(item);
    setNewPassword('');
    setConfirmNewPassword('');
    setShowNewPassword(false);
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = adminId.trim();
    const trimmedName = fullName.trim();

    if (!/^[A-Za-z0-9_-]{4,32}$/.test(trimmedId)) {
      onToast('error', 'ID Admin harus 4–32 karakter (hanya huruf, angka, -, atau _).');
      return;
    }
    if (trimmedName.length < 2) {
      onToast('error', 'Nama pengelola minimal 2 karakter.');
      return;
    }

    if (!editingAdmin) {
      if (password.length < 6) {
        onToast('error', 'Password Admin minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        onToast('error', 'Konfirmasi password tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingAdmin) {
        await api.updateAdmin(editingAdmin.ID, {
          MEMBER_ID: trimmedId,
          FULL_NAME: trimmedName,
          WHATSAPP: whatsapp.trim(),
          ADMIN_NOTE: adminNote.trim(),
          MEMBERSHIP_STATUS: status,
        });
        onToast('success', `Akun pengelola ${trimmedId} berhasil diperbarui.`);
      } else {
        await api.createAdmin({
          MEMBER_ID: trimmedId,
          FULL_NAME: trimmedName,
          PASSWORD: password,
          WHATSAPP: whatsapp.trim(),
          ADMIN_NOTE: adminNote.trim(),
          MEMBERSHIP_STATUS: status,
        });
        onToast('success', `Akun pengelola ${trimmedId} berhasil ditambahkan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan akun pengelola.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalAdmin) return;
    if (newPassword.length < 6) {
      onToast('error', 'Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      onToast('error', 'Konfirmasi password baru tidak cocok.');
      return;
    }

    setSavingPassword(true);
    try {
      await api.resetAdminPassword(passwordModalAdmin.ID, newPassword);
      onToast('success', `Password untuk ${passwordModalAdmin.MEMBER_ID} berhasil diperbarui.`);
      setPasswordModalAdmin(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal memperbarui password Admin.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAdmin = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteAdmin(deleteTarget.ID);
      onToast('success', `Akun pengelola ${deleteTarget.MEMBER_ID} telah dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus akun pengelola.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 p-6 space-y-5 shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#831843] dark:text-white">
            <ShieldCheck className="w-5 h-5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold">
              Manajemen Akun Pengelola (Admin)
            </h2>
          </div>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75">
            Tambahkan akun pengelola baru dengan ID Admin dan Password khusus, atau ubah kredensial pengelola terdaftar.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-xs font-semibold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          Tambah Akun Admin
        </button>
      </div>

      {/* Mobile Card List (no horizontal scrolling on phones) */}
      <div className="md:hidden divide-y divide-[#BE185D]/10 dark:divide-pink-400/15 rounded-xl border border-[#BE185D]/12 dark:border-pink-400/15 overflow-hidden">
        {admins.length === 0 ? (
          <div className="py-8 px-4 text-center text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70">
            Belum ada akun pengelola terdaftar.
          </div>
        ) : (
          admins.map((item) => {
            const isEnvAdmin = item.ID === 'ENV-ADMIN';
            const isSelf = item.ID === currentAdmin.ID;
            const isActive = item.MEMBERSHIP_STATUS === 'ACTIVE';

            return (
              <div key={item.ID} className="p-4 space-y-3 bg-white/70 dark:bg-[#1A0C15]/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-semibold text-[#831843] dark:text-[#F9A8D4]">
                      {item.MEMBER_ID}
                    </div>
                    <div className="font-medium text-sm text-[#2E1021] dark:text-white mt-0.5 break-words">
                      {item.FULL_NAME}
                    </div>
                    <div className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/65 mt-0.5">
                      {isSelf ? 'Sesi Aktif Anda' : isEnvAdmin ? 'Admin Environment' : item.ADMIN_NOTE || item.ID}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      isActive
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {isActive ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    {isActive ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                </div>

                {isEnvAdmin ? (
                  <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/60 pt-2 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                    Dikelola via Secret Server
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit Admin ${item.MEMBER_ID}`}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-medium text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => openPasswordModal(item)}
                      aria-label={`Ubah Password Admin ${item.MEMBER_ID}`}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-medium text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                      Sandi
                    </button>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Hapus Admin ${item.MEMBER_ID}`}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Hapus
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Tablet & Desktop Admins List Table */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-[#BE185D]/12 dark:border-pink-400/15">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#FDF2F8]/85 dark:bg-[#291522] text-xs text-[#6D3B54] dark:text-[#FBCFE8]/80">
            <tr>
              <th className="py-3 px-4 font-semibold">ID Admin</th>
              <th className="py-3 px-4 font-semibold">Nama Pengelola</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold">Login Terakhir</th>
              <th className="py-3 px-4 font-semibold text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
            {admins.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70">
                  Belum ada akun pengelola terdaftar.
                </td>
              </tr>
            ) : (
              admins.map((item) => {
                const isEnvAdmin = item.ID === 'ENV-ADMIN';
                const isSelf = item.ID === currentAdmin.ID;
                const isActive = item.MEMBERSHIP_STATUS === 'ACTIVE';

                return (
                  <tr
                    key={item.ID}
                    className="hover:bg-[#FFF7FA]/70 dark:hover:bg-[#291522]/45 transition-colors"
                  >
                    <td className="py-3 px-4 align-middle whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-[#831843] dark:text-[#F9A8D4]">
                        {item.MEMBER_ID}
                      </div>
                      <div className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/65">
                        {isSelf ? 'Sesi Aktif Anda' : isEnvAdmin ? 'Admin Environment' : item.ID}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-middle">
                      <div className="font-medium text-[#2E1021] dark:text-white">{item.FULL_NAME}</div>
                      {item.ADMIN_NOTE && (
                        <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65 line-clamp-1">
                          {item.ADMIN_NOTE}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isActive
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {isActive ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {isActive ? 'AKTIF' : 'NONAKTIF'}
                      </span>
                    </td>

                    <td className="py-3 px-4 align-middle whitespace-nowrap font-mono text-xs tabular-nums text-[#6D3B54] dark:text-[#FBCFE8]/75">
                      {item.LAST_LOGIN
                        ? new Date(item.LAST_LOGIN).toLocaleString('id-ID')
                        : 'Belum pernah'}
                    </td>

                    <td className="py-3 px-4 align-middle whitespace-nowrap text-right">
                      {isEnvAdmin ? (
                        <span className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/60">
                          Dikelola via Secret Server
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            aria-label={`Edit Admin ${item.MEMBER_ID}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-medium text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openPasswordModal(item)}
                            aria-label={`Ubah Password Admin ${item.MEMBER_ID}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-medium text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                            Password
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Hapus Admin ${item.MEMBER_ID}`}
                            title={isSelf ? 'Tidak dapat menghapus akun yang sedang login' : `Hapus ${item.MEMBER_ID}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Hapus
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Admin Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-form-modal-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/20 dark:border-pink-400/25 max-w-md w-full my-4 shadow-2xl overflow-hidden max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#BE185D]/12 dark:border-pink-400/15">
              <h3 id="admin-form-modal-title" className="font-display text-lg font-semibold text-[#831843] dark:text-white">
                {editingAdmin ? `Edit Pengelola (${editingAdmin.MEMBER_ID})` : 'Tambah Akun Pengelola Admin'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form akun admin"
                className="p-1.5 rounded-lg text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdmin} className="p-6 space-y-4">
              <div>
                <label htmlFor="admin-member-id" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  ID Admin (untuk Login)
                </label>
                <input
                  id="admin-member-id"
                  type="text"
                  required
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value.toUpperCase())}
                  placeholder="Contoh: ADMIN-GDI-02"
                  className={`${inputCls} font-mono`}
                />
                <p className="text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/65 mt-1">
                  4–32 karakter: huruf besar, angka, tanda hubung (-), atau garis bawah (_).
                </p>
              </div>

              <div>
                <label htmlFor="admin-full-name" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Nama Lengkap Pengelola
                </label>
                <input
                  id="admin-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Agus Supaat, S.Pd."
                  className={inputCls}
                />
              </div>

              {!editingAdmin && (
                <>
                  <div>
                    <label htmlFor="admin-new-pass" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                      Password Login (min. 6 karakter)
                    </label>
                    <div className="relative">
                      <input
                        id="admin-new-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password admin baru"
                        className={`${inputCls} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-confirm-pass" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                      Konfirmasi Password
                    </label>
                    <input
                      id="admin-confirm-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password admin baru"
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-whatsapp" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    No. WhatsApp (Opsional)
                  </label>
                  <input
                    id="admin-whatsapp"
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="admin-status" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Status Akses
                  </label>
                  <select
                    id="admin-status"
                    value={status}
                    disabled={editingAdmin?.ID === currentAdmin.ID}
                    onChange={(e) => setStatus(e.target.value === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE')}
                    className={inputCls}
                  >
                    <option value="ACTIVE">ACTIVE (Aktif)</option>
                    <option value="INACTIVE">INACTIVE (Nonaktif)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="admin-note" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Catatan / Jabatan (Opsional)
                </label>
                <input
                  id="admin-note"
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Contoh: Pengelola Operasional & Katalog"
                  className={inputCls}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#6D3B54] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#831843] to-[#DB2777] hover:from-[#9D174D] hover:to-[#EC4899] text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : editingAdmin ? 'Simpan Perubahan' : 'Buat Akun Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Admin Password Modal */}
      {passwordModalAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-pw-modal-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/20 dark:border-pink-400/25 max-w-md w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#BE185D]/12 dark:border-pink-400/15">
              <h3 id="admin-pw-modal-title" className="font-display text-lg font-semibold text-[#831843] dark:text-white">
                Ubah Password Admin
              </h3>
              <button
                type="button"
                onClick={() => setPasswordModalAdmin(null)}
                aria-label="Tutup ubah password admin"
                className="p-1.5 rounded-lg text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePassword} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-[#FFF7FA] dark:bg-[#140910] border border-[#BE185D]/15 dark:border-pink-400/20 text-xs">
                <div className="font-semibold text-[#831843] dark:text-white">{passwordModalAdmin.FULL_NAME}</div>
                <div className="font-mono text-[#DB2777] dark:text-[#F9A8D4] mt-0.5">{passwordModalAdmin.MEMBER_ID}</div>
              </div>

              <div>
                <label htmlFor="reset-admin-pw" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Password Baru (min. 6 karakter)
                </label>
                <div className="relative">
                  <input
                    id="reset-admin-pw"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-admin-pw-confirm" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Konfirmasi Password Baru
                </label>
                <input
                  id="reset-admin-pw-confirm"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className={inputCls}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalAdmin(null)}
                  className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#6D3B54] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#831843] to-[#DB2777] hover:from-[#9D174D] hover:to-[#EC4899] text-white text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {savingPassword ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-modal-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-red-200 dark:border-red-500/30 max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 id="admin-delete-modal-title" className="font-display text-lg font-semibold text-[#831843] dark:text-white">
              Hapus Akun Admin?
            </h3>
            <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/80 leading-relaxed">
              Akun pengelola <strong>{deleteTarget.FULL_NAME}</strong>{' '}
              (<span className="font-mono">{deleteTarget.MEMBER_ID}</span>) tidak akan bisa lagi masuk ke dashboard Admin.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-xs font-semibold text-[#6D3B54] dark:text-[#FBCFE8] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAdmin}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Admin'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
