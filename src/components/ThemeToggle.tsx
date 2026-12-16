import React from 'react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  theme: 'light' | 'dark';
  onToggle: () => void;
  variant?: 'surface' | 'gradient';
  compact?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  theme,
  onToggle,
  variant = 'surface',
  compact = false,
}) => {
  const isDark = theme === 'dark';

  const baseClass =
    variant === 'gradient'
      ? 'bg-white/12 hover:bg-white/20 text-white border border-white/20'
      : 'bg-white/85 dark:bg-[#291522] hover:bg-[#FCE7F3] dark:hover:bg-[#3A1B2E] text-[#831843] dark:text-[#FBCFE8] border border-[#BE185D]/20 dark:border-pink-400/25';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isDark}
      aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
      title={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'p-2' : 'px-3 py-2 text-xs'
      } ${baseClass}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#F5B841] shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}
      {!compact && <span>{isDark ? 'Terang' : 'Gelap'}</span>}
    </button>
  );
};
