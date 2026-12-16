import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  PauseCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import type { MembershipStatus, PublicUser } from '../../types/gardenind';

interface MemberManagementProps {
  members: PublicUser[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
}

function StatusCell({ status }: { status: MembershipStatus }) {
  if (status === 'ACTIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#831843] dark:text-[#F9A8D4]">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#DB2777] dark:text-[#F472B6]" aria-hidden="true" />
        ACTIVE
      </span>
    );
  }
  if (status === 'EXPIRED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        EXPIRED
      </span>
    );
  }
  if (status === 'SUSPENDED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-400">
        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
        SUSPENDED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
      <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
      INACTIVE
    </span>
  );
}

const inputCls =
  'w-full px-3.5 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-white dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]';

export const MemberManagement: React.FC<MemberManagementProps> = ({
  members,
  loading,
  onRefresh,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Form Modal (Create / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<PublicUser | null>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formMemberId, setFormMemberId] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formJoinDate, setFormJoinDate] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formStatus, setFormStatus] = useState<MembershipStatus>('ACTIVE');
  const [formNote, setFormNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal
  const [detailMember, setDetailMember] = useState<PublicUser | null>(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<PublicUser | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<PublicUser | null>(null);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'ALL' && m.MEMBERSHIP_STATUS !== statusFilter) return false;
      if (!q) return true;
      return (
        m.FULL_NAME.toLowerCase().includes(q) ||
        m.MEMBER_ID.toLowerCase().includes(q) ||
        m.WHATSAPP.toLowerCase().includes(q) ||
        m.CITY.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const openCreateModal = async () => {
    setEditingMember(null);
    setFormFullName('');
    setFormWhatsapp('');
    setFormAddress('');
    setFormCity('');
    setFormPassword('');
    setShowFormPassword(false);
    setFormJoinDate(new Date().toISOString().slice(0, 10));
    setFormExpiryDate('');
    setFormStatus('ACTIVE');
    setFormNote('');
    setFormOpen(true);

    try {
      const res = await api.getNextMemberId();
      setFormMemberId(res.nextId);
    } catch {
      setFormMemberId('');
    }
  };

  const openEditModal = (member: PublicUser) => {
    setEditingMember(member);
    setFormFullName(member.FULL_NAME);
    setFormMemberId(member.MEMBER_ID);
    setFormWhatsapp(member.WHATSAPP);
    setFormAddress(member.ADDRESS);
    setFormCity(member.CITY);
    setFormPassword('');
    setFormJoinDate(member.JOIN_DATE);
    setFormExpiryDate(member.EXPIRY_DATE);
    setFormStatus(member.MEMBERSHIP_STATUS);
    setFormNote(member.ADMIN_NOTE);
    setFormOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingMember) {
        await api.updateMember(editingMember.ID, {
          FULL_NAME: formFullName,
          WHATSAPP: formWhatsapp,
          ADDRESS: formAddress,
          CITY: formCity,
          JOIN_DATE: formJoinDate,
          EXPIRY_DATE: formExpiryDate,
          MEMBERSHIP_STATUS: formStatus,
          ADMIN_NOTE: formNote,
        });
        onToast('success', `Data member ${formFullName} berhasil diperbarui.`);
      } else {
        await api.createMember({
          FULL_NAME: formFullName,
          MEMBER_ID: formMemberId,
          WHATSAPP: formWhatsapp,
          ADDRESS: formAddress,
          CITY: formCity,
          PASSWORD: formPassword,
          JOIN_DATE: formJoinDate,
          EXPIRY_DATE: formExpiryDate,
          MEMBERSHIP_STATUS: formStatus,
          ADMIN_NOTE: formNote,
        });
        onToast('success', `Member ${formFullName} (${formMemberId}) berhasil ditambahkan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menyimpan data member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (member: PublicUser, nextStatus: MembershipStatus) => {
    try {
      await api.updateMemberStatus(member.ID, nextStatus);
      onToast('success', `Status ${member.MEMBER_ID} diubah menjadi ${nextStatus}.`);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mengubah status member.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      await api.resetMemberPassword(resetTarget.ID, newResetPassword);
      onToast('success', `Password untuk ${resetTarget.MEMBER_ID} berhasil direset.`);
      setResetTarget(null);
      setNewResetPassword('');
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal mereset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteMember(deleteTarget.ID);
      onToast('success', `Member ${deleteTarget.FULL_NAME} berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Gagal menghapus member.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
            Manajemen Member
          </h1>
          <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
            Kelola akun pelanggan terdaftar, ID Member unik, status keanggotaan, dan kata sandi.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Member
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#6D3B54] dark:text-pink-300/60 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari member berdasarkan nama, ID, WhatsApp, atau kota"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, ID Member, WhatsApp, atau kota..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 bg-[#FDF2F8]/60 dark:bg-[#140910] text-[#2E1021] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#EC4899]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#FDF2F8] dark:bg-[#291522] rounded-xl overflow-x-auto no-scrollbar">
          {['ALL', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'SUSPENDED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white shadow-xs'
                  : 'text-[#6D3B54] dark:text-[#FBCFE8]/75 hover:text-[#831843] dark:hover:text-white'
              }`}
            >
              {st === 'ALL' ? 'Semua' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white/90 dark:bg-[#1F0F19]/90 rounded-2xl border border-[#BE185D]/12 dark:border-pink-400/15 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#6D3B54] dark:text-[#FBCFE8]/70">
            Memuat daftar member...
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75">
              Belum ada data member yang sesuai pencarian.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Member Pertama
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Card List (no sideways scrolling required on phones) */}
            <div className="md:hidden divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
              {filteredMembers.map((member) => (
                <div key={member.ID} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-[#831843] dark:text-[#F9A8D4]">
                        {member.MEMBER_ID}
                      </div>
                      <div className="font-medium text-sm text-[#2E1021] dark:text-white mt-0.5 break-words">
                        {member.FULL_NAME}
                      </div>
                      <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 mt-0.5">
                        {[member.WHATSAPP, member.CITY].filter(Boolean).join(' · ') || 'Tanpa kontak'}
                      </div>
                    </div>
                    <div className="shrink-0">
                      <StatusCell status={member.MEMBERSHIP_STATUS} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                    <span className="font-mono text-[11px] text-[#6D3B54] dark:text-[#FBCFE8]/65 tabular-nums">
                      Gabung: {member.JOIN_DATE}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailMember(member)}
                        aria-label={`Detail ${member.FULL_NAME}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#BE185D]/15 dark:border-pink-400/20 text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(member)}
                        aria-label={`Edit ${member.FULL_NAME}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#BE185D]/15 dark:border-pink-400/20 text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(member);
                          setNewResetPassword('');
                          setShowResetPassword(false);
                        }}
                        aria-label={`Reset Password ${member.FULL_NAME}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-amber-300/60 dark:border-amber-500/30 text-[#D97706] dark:text-[#F5B841] hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                      {member.MEMBERSHIP_STATUS === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(member, 'INACTIVE')}
                          aria-label={`Nonaktifkan ${member.FULL_NAME}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-amber-300/60 dark:border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                        >
                          <UserX className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(member, 'ACTIVE')}
                          aria-label={`Aktifkan ${member.FULL_NAME}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#BE185D]/20 dark:border-pink-400/25 text-[#DB2777] dark:text-[#F472B6] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                        >
                          <UserCheck className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(member)}
                        aria-label={`Hapus ${member.FULL_NAME}`}
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FDF2F8]/80 dark:bg-[#291522] text-xs text-[#6D3B54] dark:text-[#FBCFE8]/80 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Nomor</th>
                    <th className="py-3 px-4 font-semibold">ID Member</th>
                    <th className="py-3 px-4 font-semibold">Nama Lengkap</th>
                    <th className="py-3 px-4 font-semibold">WhatsApp</th>
                    <th className="py-3 px-4 font-semibold">Tanggal Bergabung</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#BE185D]/10 dark:divide-pink-400/15">
                  {filteredMembers.map((member, index) => (
                    <tr key={member.ID} className="hover:bg-[#FDF2F8]/60 dark:hover:bg-[#291522]/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#6D3B54] dark:text-[#FBCFE8]/70 tabular-nums">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#831843] dark:text-[#F9A8D4] whitespace-nowrap">
                        {member.MEMBER_ID}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#2E1021] dark:text-white">{member.FULL_NAME}</div>
                        {member.CITY ? (
                          <div className="text-xs text-[#6D3B54] dark:text-[#FBCFE8]/65">{member.CITY}</div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#2E1021]/80 dark:text-[#FBCFE8]/80 tabular-nums whitespace-nowrap">
                        {member.WHATSAPP || '-'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#2E1021]/80 dark:text-[#FBCFE8]/80 tabular-nums whitespace-nowrap">
                        {member.JOIN_DATE}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusCell status={member.MEMBERSHIP_STATUS} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailMember(member)}
                            aria-label={`Detail ${member.FULL_NAME}`}
                            title="Detail Member"
                            className="p-2 rounded-lg text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            aria-label={`Edit ${member.FULL_NAME}`}
                            title="Edit Member"
                            className="p-2 rounded-lg text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(member);
                              setNewResetPassword('');
                              setShowResetPassword(false);
                            }}
                            aria-label={`Reset Password ${member.FULL_NAME}`}
                            title="Reset Password"
                            className="p-2 rounded-lg text-[#D97706] dark:text-[#F5B841] hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          {member.MEMBERSHIP_STATUS === 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(member, 'INACTIVE')}
                              aria-label={`Nonaktifkan ${member.FULL_NAME}`}
                              title="Nonaktifkan Member"
                              className="p-2 rounded-lg text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                            >
                              <UserX className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(member, 'ACTIVE')}
                              aria-label={`Aktifkan ${member.FULL_NAME}`}
                              title="Aktifkan Member"
                              className="p-2 rounded-lg text-[#DB2777] dark:text-[#F472B6] hover:bg-[#FCE7F3] dark:hover:bg-[#291522] cursor-pointer"
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(member)}
                            aria-label={`Hapus ${member.FULL_NAME}`}
                            title="Hapus Member"
                            className="p-2 rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-form-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-2xl w-full p-5 sm:p-6 my-4 sm:my-8 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2
                id="member-form-title"
                className="font-display text-xl font-semibold text-[#831843] dark:text-white"
              >
                {editingMember ? `Edit Member — ${editingMember.MEMBER_ID}` : 'Tambah Member Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup formulir member"
                className="p-1.5 rounded-lg text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#831843] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="m-fullname" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    id="m-fullname"
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="Contoh: Siti Rahayu"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="m-id" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    ID Member (Otomatis / Unik)
                  </label>
                  <input
                    id="m-id"
                    type="text"
                    disabled={Boolean(editingMember)}
                    value={formMemberId}
                    onChange={(e) => setFormMemberId(e.target.value.toUpperCase())}
                    placeholder="GDI-2026-0001"
                    className={`${inputCls} bg-[#FDF2F8]/60 dark:bg-[#140910] font-mono disabled:opacity-70`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="m-wa" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    id="m-wa"
                    type="text"
                    value={formWhatsapp}
                    onChange={(e) => setFormWhatsapp(e.target.value)}
                    placeholder="081234567890"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="m-city" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Kota / Kabupaten
                  </label>
                  <input
                    id="m-city"
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    placeholder="Contoh: Malang, Jawa Timur"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="m-address" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Alamat Lengkap
                </label>
                <input
                  id="m-address"
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Alamat rumah atau kebun pelanggan"
                  className={inputCls}
                />
              </div>

              {!editingMember && (
                <div>
                  <label htmlFor="m-pass" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Password Awal * (min. 6 karakter)
                  </label>
                  <div className="relative">
                    <input
                      id="m-pass"
                      type={showFormPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="Buat password awal untuk member"
                      className={`${inputCls} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowFormPassword((v) => !v)}
                      aria-label={showFormPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
                    >
                      {showFormPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="m-join" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Tanggal Bergabung
                  </label>
                  <input
                    id="m-join"
                    type="date"
                    value={formJoinDate}
                    onChange={(e) => setFormJoinDate(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="m-expiry" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Masa Berlaku (Opsional)
                  </label>
                  <input
                    id="m-expiry"
                    type="date"
                    value={formExpiryDate}
                    onChange={(e) => setFormExpiryDate(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label htmlFor="m-status" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                    Status Keanggotaan
                  </label>
                  <select
                    id="m-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as MembershipStatus)}
                    className={inputCls}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="EXPIRED">EXPIRED</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="m-note" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Catatan Admin
                </label>
                <textarea
                  id="m-note"
                  rows={2}
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Catatan komoditas tanaman atau riwayat layanan pelanggan"
                  className={inputCls}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#BE185D]/10 dark:border-pink-400/15">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] hover:bg-[#FDF2F8] dark:hover:bg-[#291522] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : editingMember ? 'Simpan Perubahan' : 'Simpan Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Member Modal */}
      {detailMember && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-lg w-full p-5 sm:p-6 my-4 shadow-2xl max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2
                id="member-detail-title"
                className="font-display text-xl font-semibold text-[#831843] dark:text-white"
              >
                Detail Pelanggan
              </h2>
              <button
                type="button"
                onClick={() => setDetailMember(null)}
                aria-label="Tutup detail member"
                className="p-1.5 rounded-lg text-[#6D3B54] dark:text-[#FBCFE8]/70 hover:text-[#831843] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65 shrink-0">ID Member</dt>
                <dd className="font-mono font-semibold text-[#831843] dark:text-[#F9A8D4] text-right">
                  {detailMember.MEMBER_ID}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65 shrink-0">Nama Lengkap</dt>
                <dd className="font-semibold text-[#2E1021] dark:text-white text-right">{detailMember.FULL_NAME}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65 shrink-0">WhatsApp</dt>
                <dd className="font-mono text-right">{detailMember.WHATSAPP || '-'}</dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4 py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65 shrink-0">Alamat / Kota</dt>
                <dd className="sm:text-right">
                  {[detailMember.ADDRESS, detailMember.CITY].filter(Boolean).join(', ') || '-'}
                </dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65">Tanggal Bergabung</dt>
                <dd className="font-mono">{detailMember.JOIN_DATE}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65">Masa Berlaku</dt>
                <dd className="font-mono">{detailMember.EXPIRY_DATE || 'Berlaku tanpa batas'}</dd>
              </div>
              <div className="flex justify-between py-2 border-b border-[#BE185D]/10 dark:border-pink-400/15">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65">Status</dt>
                <dd>
                  <StatusCell status={detailMember.MEMBERSHIP_STATUS} />
                </dd>
              </div>
              <div className="py-2">
                <dt className="text-[#6D3B54] dark:text-[#FBCFE8]/65 mb-1">Catatan Admin</dt>
                <dd className="p-3 rounded-xl bg-[#FDF2F8] dark:bg-[#291522] text-xs leading-relaxed">
                  {detailMember.ADMIN_NOTE || 'Tidak ada catatan khusus.'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pw-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-[#BE185D]/15 dark:border-pink-400/20 max-w-md w-full p-6 shadow-2xl">
            <h2
              id="reset-pw-title"
              className="font-display text-xl font-semibold text-[#831843] dark:text-white mb-2"
            >
              Reset Password Member
            </h2>
            <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mb-4">
              Atur password baru untuk <strong>{resetTarget.FULL_NAME}</strong> ({resetTarget.MEMBER_ID}).
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-pw-input" className="block text-xs font-semibold text-[#2E1021] dark:text-[#FBCFE8] mb-1">
                  Password Baru (min. 6 karakter)
                </label>
                <div className="relative">
                  <input
                    id="reset-pw-input"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="Masukkan password baru"
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    aria-label={showResetPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#6D3B54] dark:text-[#FBCFE8]/70 cursor-pointer"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#BE185D] to-[#EC4899] text-white text-sm font-semibold cursor-pointer"
                >
                  {submitting ? 'Memproses...' : 'Simpan Password Baru'}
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
          aria-labelledby="del-member-title"
        >
          <div className="bg-white dark:bg-[#1F0F19] rounded-2xl border border-red-200 dark:border-red-500/30 max-w-md w-full p-6 shadow-2xl">
            <h2
              id="del-member-title"
              className="font-display text-xl font-semibold text-red-900 dark:text-red-300 mb-2"
            >
              Konfirmasi Hapus Member
            </h2>
            <p className="text-sm text-[#2E1021]/80 dark:text-[#FBCFE8]/80 mb-5">
              Anda yakin ingin menghapus member <strong>{deleteTarget.FULL_NAME}</strong> ({deleteTarget.MEMBER_ID})?
              Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#BE185D]/20 dark:border-pink-400/25 text-sm font-medium text-[#831843] dark:text-[#FBCFE8] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDeleteMember}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus Member'}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
