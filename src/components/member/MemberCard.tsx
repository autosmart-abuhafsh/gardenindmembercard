import React from 'react';
import { motion } from 'motion/react';
import { Award, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { PublicUser } from '../../types/gardenind';
import { BrandMark } from '../BrandMark';

interface MemberCardProps {
  member: PublicUser;
}

export const MemberCard: React.FC<MemberCardProps> = ({ member }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#831843] dark:text-[#FDF2F8]">
          Kartu Identitas Digital Member
        </h1>
        <p className="text-sm text-[#6D3B54] dark:text-[#FBCFE8]/75 mt-1">
          Identitas resmi pelanggan terdaftar Garden Flower Indah — Gardenind.
        </p>
      </div>

      <div className="max-w-xl">
        {/* Exclusive Rose Pink Gradient Digital Membership Card */}
        <motion.div
          whileHover={{ y: -3 }}
          transition={{ duration: 0.25 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#831843] via-[#BE185D] to-[#EC4899] text-white p-5 sm:p-8 border border-[#FBCFE8]/40 shadow-xl shadow-pink-800/25"
        >
          {/* Subtle geometric botanical ornament */}
          <div
            className="absolute -right-12 -top-12 w-48 h-48 rounded-full border border-[#FDE68A]/20 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -right-4 -top-4 w-32 h-32 rounded-full border border-white/20 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="flex items-center gap-3">
              <BrandMark className="w-10 h-10 sm:w-11 sm:h-11 shrink-0" variant="gold" />
              <div>
                <div className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white">
                  GARDENIND
                </div>
                <div className="text-xs text-[#FDE68A] font-medium">
                  Garden Flower Indah
                </div>
              </div>
            </div>

            <div className="sm:text-right">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE68A] whitespace-nowrap">
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>PELANGGAN SETIA</span>
              </div>
              <div className="text-[11px] text-pink-100/75 mt-0.5">Official Digital Card</div>
            </div>
          </div>

          <div className="relative space-y-5">
            <div>
              <div className="text-xs text-pink-100/75">Nama Member</div>
              <div className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight mt-0.5 break-words">
                {member.FULL_NAME}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-white/20">
              <div>
                <div className="text-xs text-pink-100/70">ID Member</div>
                <div className="font-mono text-sm font-semibold text-[#FDE68A] mt-0.5 tabular-nums">
                  {member.MEMBER_ID}
                </div>
              </div>
              <div>
                <div className="text-xs text-pink-100/70">Tanggal Bergabung</div>
                <div className="font-mono text-sm text-white mt-0.5 tabular-nums">
                  {member.JOIN_DATE}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-xs text-pink-100/70">Status Keanggotaan</div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FBCFE8] mt-0.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#FDE68A]" aria-hidden="true" />
                  <span>{member.MEMBERSHIP_STATUS}</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="mt-4 p-4 rounded-2xl bg-white/90 dark:bg-[#1F0F19]/90 border border-[#BE185D]/12 dark:border-pink-400/15 flex items-start gap-3 text-xs text-[#6D3B54] dark:text-[#FBCFE8]/80 leading-relaxed shadow-sm">
          <ShieldCheck className="w-4 h-4 text-[#DB2777] dark:text-[#F472B6] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            Tunjukkan ID Member (<span className="font-mono font-semibold text-[#831843] dark:text-white">{member.MEMBER_ID}</span>) saat melakukan
            pemesanan pupuk, konsultasi racik pupuk khusus, atau pemesanan bibit kepada pengelola Gardenind.
          </div>
        </div>
      </div>
    </motion.div>
  );
};

