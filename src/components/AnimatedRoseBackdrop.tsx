import React from 'react';

export const AnimatedRoseBackdrop: React.FC = () => {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#FFF7FA] dark:bg-[#140910]"
      aria-hidden="true"
    >
      {/* Moving Rose & Sakura Gradient Orbs */}
      <div className="animate-orb-a absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full bg-gradient-to-br from-[#F472B6]/35 via-[#EC4899]/25 to-[#FDA4AF]/20 dark:from-[#BE185D]/35 dark:via-[#9D174D]/25 dark:to-[#831843]/20 blur-3xl will-change-transform" />
      <div className="animate-orb-b absolute top-1/3 -right-28 w-[34rem] h-[34rem] rounded-full bg-gradient-to-tr from-[#DB2777]/25 via-[#F9A8D4]/35 to-[#FBCFE8]/30 dark:from-[#EC4899]/25 dark:via-[#831843]/30 dark:to-[#500724]/30 blur-3xl will-change-transform" />
      <div className="animate-orb-c absolute -bottom-36 left-1/3 w-[28rem] h-[28rem] rounded-full bg-gradient-to-r from-[#FDA4AF]/30 via-[#F472B6]/25 to-[#F5B841]/15 dark:from-[#9D174D]/30 dark:via-[#BE185D]/20 dark:to-[#F5B841]/10 blur-3xl will-change-transform" />

      {/* Subtle architectural botanical dot grid */}
      <div
        className="absolute inset-0 opacity-[0.35] dark:opacity-[0.16]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(190, 24, 93, 0.14) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
};
