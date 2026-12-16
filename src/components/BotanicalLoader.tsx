import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface BotanicalLoaderProps {
  durationMs?: number;
  title?: string;
  subtitle?: string;
  onComplete: () => void;
}

const LOADING_MESSAGES = [
  'Menyiapkan taman digital Gardenind...',
  'Menghubungkan Perpustakaan URL & katalog pupuk...',
  'Menyelaraskan kartu keanggotaan pelanggan...',
  'Hampir siap memasuki portal Garden Flower Indah...',
];

export const BotanicalLoader: React.FC<BotanicalLoaderProps> = ({
  durationMs = 5000,
  title = 'GARDENIND MEMBER HUB',
  subtitle = 'Your Trusted Gardening Partner.',
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(durationMs / 1000));

  useEffect(() => {
    const startTime = performance.now();
    let frameId = 0;
    let finished = false;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      const remaining = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));

      setProgress(pct);
      setSecondsLeft(remaining);

      if (elapsed >= durationMs) {
        if (!finished) {
          finished = true;
          onComplete();
        }
        return;
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [durationMs, onComplete]);

  const messageIndex = Math.min(
    LOADING_MESSAGES.length - 1,
    Math.floor((progress / 100) * LOADING_MESSAGES.length),
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 overflow-hidden bg-gradient-to-br from-[#831843] via-[#BE185D] to-[#DB2777] dark:from-[#140910] dark:via-[#4A0D28] dark:to-[#831843] text-white"
    >
      {/* Animated Moving Orbs inside Loader */}
      <div
        className="animate-orb-a absolute -top-24 -left-24 w-96 h-96 rounded-full bg-pink-300/25 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="animate-orb-b absolute -bottom-24 -right-24 w-[28rem] h-[28rem] rounded-full bg-rose-200/20 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="relative z-10 max-w-md w-full flex flex-col items-center text-center"
      >
        {/* Blooming Emblem with Orbital Petal Rings */}
        <div className="relative w-32 h-32 flex items-center justify-center mb-8">
          <div
            className="animate-spin-slow absolute inset-0 rounded-full border-2 border-dashed border-pink-200/45"
            aria-hidden="true"
          />
          <div
            className="animate-spin-slow absolute inset-3 rounded-full border border-[#F5B841]/55"
            style={{ animationDirection: 'reverse', animationDuration: '9s' }}
            aria-hidden="true"
          />
          <motion.div
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-2xl"
          >
            <BrandMark className="w-12 h-12" variant="white" />
          </motion.div>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-medium tracking-widest uppercase text-pink-100/90 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-[#F5B841]" aria-hidden="true" />
          <span>Garden Flower Indah</span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight bg-gradient-to-r from-white via-pink-100 to-[#FDE68A] bg-clip-text text-transparent animate-gradient-text mb-2">
          {title}
        </h1>
        <p className="font-display text-base sm:text-lg text-pink-100/90 mb-8">{subtitle}</p>

        {/* Progress Bar */}
        <div className="w-full space-y-2.5">
          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden border border-white/20 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FBCFE8] via-[#F9A8D4] to-[#F5B841] transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-pink-100/85 gap-2">
            <span className="truncate">{LOADING_MESSAGES[messageIndex]}</span>
            <span className="font-mono font-semibold tabular-nums shrink-0">
              {Math.round(progress)}% · {secondsLeft}d
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
