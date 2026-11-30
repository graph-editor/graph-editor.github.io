import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  X,
  Gauge,
  ChevronDown,
} from 'lucide-react';
import { AlgorithmStep, ThemeMode } from '../types/graph';
import confetti from 'canvas-confetti';

interface AlgorithmControlsProps {
  steps: AlgorithmStep[];
  currentStepIndex: number;
  onSetStepIndex: (index: number) => void;
  onClose: () => void;
  theme?: ThemeMode;
}

export const AlgorithmControls: React.FC<AlgorithmControlsProps> = ({
  steps,
  currentStepIndex,
  onSetStepIndex,
  onClose,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(300); // ms per step (Fast default)

  const currentStep = steps[currentStepIndex];
  const totalSteps = steps.length;

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;

    if (currentStepIndex >= totalSteps - 1) {
      setIsPlaying(false);
      confetti({
        particleCount: 35,
        spread: 55,
        origin: { y: 0.82 },
      });
      return;
    }

    const timer = setTimeout(() => {
      onSetStepIndex(currentStepIndex + 1);
    }, speed);

    return () => clearTimeout(timer);
  }, [isPlaying, currentStepIndex, totalSteps, speed, onSetStepIndex]);

  const handlePrev = () => {
    setIsPlaying(false);
    if (currentStepIndex > 0) {
      onSetStepIndex(currentStepIndex - 1);
    }
  };

  const handleNext = () => {
    setIsPlaying(false);
    if (currentStepIndex < totalSteps - 1) {
      onSetStepIndex(currentStepIndex + 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    onSetStepIndex(0);
  };

  const speedLabel = speed === 300 ? 'Fast (0.3s)' : speed === 800 ? 'Normal (0.8s)' : 'Slow (1.5s)';

  // Calculate percentage for custom slider background
  const progressPercent = totalSteps > 1 ? (currentStepIndex / (totalSteps - 1)) * 100 : 100;

  return (
    <div
      data-tour="algo-player"
      className={`backdrop-blur-xl border rounded-2xl p-3 sm:p-4 lg:p-5 select-none w-full max-h-full overflow-y-auto overscroll-contain animate-slide-up ${
      isLight ? 'bg-[#FFFFFF]/98 border-[#E2E8F0] text-[#18181B] shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : 'bg-[var(--bg-surface)]/96 border-[var(--border-color)] text-[var(--text-primary)] shadow-2xl'
    }`}>
      {/* Top Header Row: Indicator Dot + Title + Step Badge | Speed + Close */}
      <div className={`flex flex-wrap items-center justify-between gap-2 pb-2 border-b ${isLight ? 'border-[#E2E8F0]' : 'border-[var(--border-color)]'}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full ${isLight ? 'bg-[#2563EB]' : 'bg-emerald-500'} shrink-0`} />
          <h3 className={`font-bold text-xs sm:text-sm tracking-tight truncate font-sans ${isLight ? 'text-[#18181B]' : 'text-[var(--text-primary)]'}`}>{currentStep.title}</h3>
          <span className={`text-[11px] sm:text-xs px-2 sm:px-2.5 py-0.5 rounded-full font-mono font-medium shrink-0 ${
            isLight ? 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#18181B]' : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
          }`}>
            Step {currentStepIndex + 1} / {totalSteps}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto">
          {/* Speed Selector Pill */}
          <div className={`relative flex items-center border rounded-lg px-2 sm:px-2.5 py-1 text-xs ${
            isLight ? 'bg-[#F1F5F9] border-[#E2E8F0] text-[#18181B]' : 'bg-[var(--bg-surface-elevated)] border-[var(--border-color)] text-[var(--text-secondary)]'
          }`}>
            <Gauge size={13} className={`mr-1 sm:mr-1.5 ${isLight ? 'text-[#2563EB]' : 'text-[var(--color-accent)]'}`} />
            <select
              value={speed}
              onChange={e => setSpeed(Number(e.target.value))}
              aria-label="Playback speed"
              className={`bg-transparent text-[11px] sm:text-xs focus:outline-none cursor-pointer pr-4 appearance-none font-mono ${
                isLight ? 'text-[#18181B] font-medium' : 'text-[var(--text-primary)]'
              }`}
            >
              <option value={300} className={isLight ? 'bg-white text-[#18181B]' : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'}>Fast (0.3s)</option>
              <option value={800} className={isLight ? 'bg-white text-[#18181B]' : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'}>Normal (0.8s)</option>
              <option value={1500} className={isLight ? 'bg-white text-[#18181B]' : 'bg-[var(--bg-surface)] text-[var(--text-primary)]'}>Slow (1.5s)</option>
            </select>
            <ChevronDown size={12} className={`pointer-events-none absolute right-2 ${isLight ? 'text-[#64748B]' : 'text-[var(--text-muted)]'}`} />
          </div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors touch-target-compact flex items-center justify-center cursor-pointer ${
              isLight ? 'text-[#64748B] hover:text-[#18181B] hover:bg-[#E2E8F0]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title="Close Tracer (Esc)"
            aria-label="Close Algorithm Tracer"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Description Text */}
      <div className={`pt-2 pb-1.5 sm:pt-2.5 sm:pb-2 text-xs leading-relaxed min-h-[32px] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 ${
        isLight ? 'text-[#334155] font-mono' : 'text-[var(--text-secondary)]'
      }`}>
        <span className="min-w-0">{currentStep.description}</span>
        {currentStep.dataStructureView && currentStep.dataStructureView.items.length > 0 && (
          <span className={`inline-block self-start sm:self-auto text-[11px] font-mono px-2 py-0.5 rounded border max-w-full truncate shrink-0 ${
            isLight ? 'text-[#2563EB] bg-[#EFF6FF] border-[#BFDBFE] font-semibold' : 'text-[var(--accent-soft-text)] bg-[var(--bg-surface-elevated)] border-[var(--border-color)]'
          }`}>
            {currentStep.dataStructureView.name}: [{currentStep.dataStructureView.items.slice(0, 5).join(', ')}]
          </span>
        )}
      </div>

      {/* Progress Slider */}
      <div className="py-1.5 sm:py-2">
        <div className="relative w-full flex items-center">
          <input
            type="range"
            min="0"
            max={Math.max(0, totalSteps - 1)}
            value={currentStepIndex}
            onChange={e => {
              setIsPlaying(false);
              onSetStepIndex(Number(e.target.value));
            }}
            aria-label="Algorithm step progress"
            style={{
              background: `linear-gradient(to right, ${isLight ? '#2563EB' : 'var(--color-accent)'} 0%, ${isLight ? '#2563EB' : 'var(--color-accent)'} ${progressPercent}%, ${isLight ? '#E2E8F0' : 'var(--border-color)'} ${progressPercent}%, ${isLight ? '#E2E8F0' : 'var(--border-color)'} 100%)`,
            }}
            className={`w-full h-2 sm:h-1.5 rounded-lg appearance-none cursor-pointer focus:outline-none ${isLight ? 'accent-[#2563EB]' : 'accent-[var(--color-accent)]'}`}
          />
        </div>
      </div>

      {/* Centered Controls: Reset, Prev, Play/Pause, Next */}
      <div className="flex items-center justify-center gap-2 sm:gap-3 pt-1">
        <button
          onClick={handleReset}
          className={`p-2 rounded-xl transition-colors touch-target flex items-center justify-center cursor-pointer ${
            isLight ? 'text-[#64748B] hover:text-[#18181B] hover:bg-[#F1F5F9]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Reset to Step 1"
          aria-label="Reset to first step"
        >
          <RotateCcw size={16} />
        </button>

        <button
          onClick={handlePrev}
          disabled={currentStepIndex === 0}
          className={`p-2 disabled:opacity-30 rounded-xl transition-colors touch-target flex items-center justify-center cursor-pointer ${
            isLight ? 'text-[#18181B] hover:bg-[#F1F5F9]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Previous Step"
          aria-label="Previous step"
        >
          <SkipBack size={18} />
        </button>

        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className={`w-11 h-11 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center transition-all transform active:scale-95 cursor-pointer ${
            isLight
              ? 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#2563EB] text-[#2563EB]'
              : 'bg-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] border-transparent text-[var(--color-accent-ink)] shadow-lg shadow-black/30'
          }`}
          title={isPlaying ? 'Pause' : 'Play'}
          aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} className="translate-x-0.5" />}
        </button>

        <button
          onClick={handleNext}
          disabled={currentStepIndex === totalSteps - 1}
          className={`p-2 disabled:opacity-30 rounded-xl transition-colors touch-target flex items-center justify-center cursor-pointer ${
            isLight ? 'text-[#18181B] hover:bg-[#F1F5F9]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Next Step"
          aria-label="Next step"
        >
          <SkipForward size={18} />
        </button>
      </div>
    </div>
  );
};
