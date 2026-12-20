import React, { useEffect, useRef, useState } from 'react';
import { Crown } from 'lucide-react';

interface GameLaunchLoaderProps {
  variant: 'jili' | 'spribe';
  durationMs?: number;
  onComplete: () => void;
}

export const GameLaunchLoader: React.FC<GameLaunchLoaderProps> = ({
  variant,
  durationMs = 2600,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;
    let doneTimer: number | null = null;

    const tick = (now: number) => {
      const elapsed = now - start;
      const linear = Math.min(1, elapsed / durationMs);
      // Smooth ease-out curve that feels like an authentic JILI / Spribe game client loading
      const eased = 1 - Math.pow(1 - linear, 2.2);
      setProgress(Math.round(eased * 100));

      if (linear < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setFading(true);
        doneTimer = window.setTimeout(() => onCompleteRef.current(), 220);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (doneTimer !== null) window.clearTimeout(doneTimer);
    };
  }, [durationMs]);

  if (variant === 'jili') {
    return (
      <div
        className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none transition-opacity duration-200 ${
          fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 36%, #1D4ED8 0%, #091E63 46%, #020822 100%)',
        }}
      >
        {/* Subtle Gold Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl opacity-35"
          style={{
            background: 'radial-gradient(circle, #FACC15 0%, #B45309 45%, transparent 72%)',
          }}
        />

        <div className="relative z-10 flex flex-col items-center text-center w-full max-w-[290px]">
          {/* Provider Mark */}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-black/35 border border-[#FACC15]/50 px-3 py-1 mb-5 shadow-md">
            <Crown className="w-3.5 h-3.5 text-[#FDE047] fill-[#F59E0B]" />
            <span className="text-[11px] font-black tracking-[0.22em] text-[#FEF08A] uppercase">
              JILI · L7 GAMES
            </span>
          </div>

          {/* Game Logo */}
          <div className="relative flex flex-col items-center">
            <div
              className="text-[15px] font-black tracking-[0.3em] text-[#FDE047] uppercase mb-1"
              style={{ textShadow: '0 2px 6px rgba(0,0,0,0.85)' }}
            >
              L7
            </div>
            <div
              className="text-[40px] font-black italic leading-none tracking-tight"
              style={{
                background: 'linear-gradient(180deg, #FFFFFF 0%, #FDE047 52%, #EA580C 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 5px 12px rgba(0,0,0,0.75))',
              }}
            >
              Super Ace
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full mt-10 space-y-2">
            <div className="relative h-3 w-full rounded-full bg-[#060F33] border border-[#FACC15]/60 p-[2px] shadow-inner overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: `${progress}%`,
                  background:
                    'linear-gradient(90deg, #B45309 0%, #F59E0B 45%, #FEF08A 85%, #FFFFFF 100%)',
                  boxShadow: '0 0 12px rgba(250,204,21,0.7)',
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold px-0.5">
              <span className="text-[#CBD5E1] tracking-wide">
                {progress < 100 ? 'Loading game resources...' : 'Ready!'}
              </span>
              <span className="font-mono-num text-[#FDE047]">{progress}%</span>
            </div>
          </div>

          <div className="mt-8 text-[10px] font-semibold tracking-[0.18em] text-blue-200/70 uppercase">
            Golden Card Combo · Powered by L7
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none transition-opacity duration-200 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #2B0B14 0%, #14080E 48%, #090A0D 100%)',
      }}
    >
      {/* Subtle Crimson Radar Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl opacity-30"
        style={{
          background: 'radial-gradient(circle, #E50924 0%, #7F1D1D 50%, transparent 72%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-[290px]">
        {/* Spribe-style Aviator Plane Emblem */}
        <div className="relative w-20 h-20 rounded-full border-2 border-[#E50924]/70 bg-black/50 flex items-center justify-center mb-4 shadow-[0_0_28px_rgba(229,9,36,0.45)]">
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#FF3B5C] animate-spin" />
          <svg
            viewBox="0 0 64 40"
            className="w-12 h-8 text-[#E50924] drop-shadow-[0_0_10px_rgba(229,9,36,0.85)]"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M5 27 L17 21 L12 10 L18 9 L28 19 L46 16 C51 15 57 17 59 19 C56 22 50 24 44 24 L27 27 L18 33 L13 32 L18 26 L7 29 Z" />
            <circle cx="52" cy="19" r="1.8" fill="#FFFFFF" />
          </svg>
        </div>

        {/* Title */}
        <div className="text-[34px] font-black italic tracking-tight text-[#E50924] leading-none drop-shadow-[0_3px_12px_rgba(229,9,36,0.5)]">
          L7 Crash
        </div>
        <div className="mt-1.5 text-[11px] font-bold tracking-[0.26em] text-slate-300 uppercase">
          SPRIBE STYLE · AVIATOR
        </div>

        {/* Progress Bar */}
        <div className="w-full mt-9 space-y-2">
          <div className="relative h-2.5 w-full rounded-full bg-[#1C1D24] border border-white/15 p-[2px] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #991B1B 0%, #E50924 65%, #FB7185 100%)',
                boxShadow: '0 0 12px rgba(229,9,36,0.75)',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-bold px-0.5">
            <span className="text-slate-300 tracking-wide">
              {progress < 100 ? 'Connecting to flight server...' : 'Takeoff ready!'}
            </span>
            <span className="font-mono-num text-[#FF4D6A]">{progress}%</span>
          </div>
        </div>

        <div className="mt-8 text-[10px] font-semibold tracking-[0.18em] text-slate-500 uppercase">
          Provably Fair · Real-Time Multiplier
        </div>
      </div>
    </div>
  );
};
