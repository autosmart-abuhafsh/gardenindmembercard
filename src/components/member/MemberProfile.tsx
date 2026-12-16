import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { api } from '../../services/api';
import type { PublicUser } from '../../types/gardenind';

interface MemberProfileProps {
  member: PublicUser;
  onToast: (type: 'success' | 'error', message: string) => void;
}

export const MemberProfile: React.FC<MemberProfileProps> = ({ member, onToast }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onToast('error', 'Konfirmasi password baru tidak sama.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.changeMemberPassword({ currentPassword, newPassword });
      onToast('success', res.message || 'Password berhasil diubah.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengubah password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-8 max-w-3xl"
    >
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
          Profil Keanggotaan
        </h1>
        <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
          Informasi identitas pelanggan Anda dan pengaturan keamanan kata sandi.
        </p>
      </div>

      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-6 space-y-4 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white">Data Pelanggan</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">ID Member</dt>
            <dd className="font-mono font-semibold text-[#831843] dark:text-[#F9A8D4] mt-0.5">{member.MEMBER_ID}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">Status Keanggotaan</dt>
            <dd className="inline-flex items-center gap-1.5 font-semibold text-[#831843] dark:text-white mt-0.5">
              <CheckCircle2 className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
              {member.MEMBERSHIP_STATUS}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">Nama Lengkap</dt>
            <dd className="font-medium mt-0.5">{member.FULL_NAME}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">WhatsApp</dt>
            <dd className="font-mono mt-0.5">{member.WHATSAPP || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">Kota / Alamat</dt>
            <dd className="mt-0.5">{[member.ADDRESS, member.CITY].filter(Boolean).join(', ') || '-'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">Tanggal Bergabung</dt>
            <dd className="font-mono mt-0.5">{member.JOIN_DATE}</dd>
          </div>
        </dl>
      </div>

      <form
        onSubmit={handleChangePassword}
        className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-6 space-y-4 shadow-sm"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#DB2777] dark:text-[#F5B841]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#831843] dark:text-white">Ubah Password</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer"
          >
            {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showPasswords ? 'Sembunyikan' : 'Tampilkan'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="p-cur" className="block text-xs font-semibold mb-1">
              Password Saat Ini *
            </label>
            <input
              id="p-cur"
              type={showPasswords ? 'text' : 'password'}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
            />
          </div>
          <div>
            <label htmlFor="p-new" className="block text-xs font-semibold mb-1">
              Password Baru * (min. 6)
            </label>
            <input
              id="p-new"
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
            />
          </div>
          <div>
            <label htmlFor="p-conf" className="block text-xs font-semibold mb-1">
              Ulangi Password Baru *
            </label>
            <input
              id="p-conf"
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-sm focus:outline-none focus:ring-2 focus:ring-[#BE185D]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#831843] to-[#DB2777] hover:from-[#9D174D] hover:to-[#EC4899] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Perbarui Password'}
          </button>
        </div>
      </form>
    </motion.div>
  );
};

