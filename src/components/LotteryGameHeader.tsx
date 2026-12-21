import React, { useState } from 'react';
import { ChevronLeft, Headphones, RefreshCw, Volume2, VolumeX, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ModalSheet } from './ModalSheet';
import { usePlatform } from '../context/PlatformContext';
import { BDT_PER_USD, formatUsdFromBdt } from '../services/lotteryGamesService';

interface LotteryGameHeaderProps {
  title: string;
  soundOn: boolean;
  onToggleSound: () => void;
}

export const LotteryGameHeader: React.FC<LotteryGameHeaderProps> = ({
  title,
  soundOn,
  onToggleSound,
}) => {
  const navigate = useNavigate();
  const { balance, refreshBalance, siteSettings } = usePlatform();
  const [announcementOpen, setAnnouncementOpen] = useState(false);

  return (
    <>
      <div className="coral-gradient rounded-b-[28px] px-3 pt-2.5 pb-12 text-white shadow-md border-b-2 border-[#E60012]">
        {/* Top App Bar matching Website Deep Navy + Crimson Red Theme */}
        <div className="flex items-center justify-between h-10">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to home"
            className="l7-back-btn !w-9 !h-9"
          >
            <ChevronLeft className="w-5 h-5 text-white stroke-[2.75]" />
          </button>

          <div className="flex items-center gap-1.5 select-none">
            <span className="px-2 py-0.5 rounded-lg bg-[#E60012] text-white text-[13px] font-black italic tracking-tight shadow-xs">
              L7
            </span>
            <span className="text-[20px] font-black italic tracking-tight text-white uppercase drop-shadow-sm">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate('/customer-service')}
              aria-label="Customer service"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <Headphones className="w-5 h-5 text-white" />
            </button>
            <button
              type="button"
              onClick={onToggleSound}
              aria-label="Toggle sound"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              {soundOn ? (
                <Volume2 className="w-5 h-5 text-white" />
              ) : (
                <VolumeX className="w-5 h-5 text-white/70" />
              )}
            </button>
          </div>
        </div>

        {/* USD Wallet Balance Card (K3 / 5D / Trx WinGo ONLY display balance in USD $) */}
        <div className="mt-2.5 rounded-2xl bg-white border border-slate-200 text-[#061852] p-3.5 shadow-md flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[24px] font-extrabold font-mono-num tracking-tight text-[#061852] leading-none">
                {formatUsdFromBdt(balance)}
              </span>
              <button
                type="button"
                onClick={refreshBalance}
                aria-label="Refresh USD balance"
                className="p-1 rounded-full text-slate-400 hover:text-[#E60012] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Wallet className="w-3.5 h-3.5 text-[#E60012]" />
              <span>Wallet balance (USD · $1 = ৳{BDT_PER_USD})</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/deposit')}
              className="px-4 py-1.5 rounded-full l7-cta-gradient text-white text-[11px] font-extrabold shadow-sm active:scale-95 transition-transform cursor-pointer"
            >
              Deposit
            </button>
            <button
              type="button"
              onClick={() => navigate('/withdraw')}
              className="px-4 py-1 rounded-full bg-[#F3F6FB] border border-slate-200 text-[#061852] text-[11px] font-extrabold active:scale-95 transition-transform cursor-pointer hover:bg-slate-100"
            >
              Withdraw
            </button>
          </div>
        </div>

        {/* Announcement Strip matching Website White + Navy + Red Theme */}
        <div className="mt-2.5 rounded-full bg-white/95 border border-white text-[#061852] pl-3 pr-1.5 py-1 flex items-center gap-2 shadow-xs">
          <Volume2 className="w-4 h-4 text-[#E60012] shrink-0" />
          <div className="flex-1 overflow-hidden whitespace-nowrap text-[11px] font-medium text-[#061852] truncate">
            {siteSettings.announcementText || 'Welcome to LOTTERY7! Live 24/7 draws synced in real time.'}
          </div>
          <button
            type="button"
            onClick={() => setAnnouncementOpen(true)}
            className="shrink-0 rounded-full l7-cta-gradient text-white px-3.5 py-1 text-[11px] font-bold shadow-xs cursor-pointer"
          >
            Detail
          </button>
        </div>
      </div>

      <ModalSheet
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        title="Platform Announcement"
        tone="light"
      >
        <p className="text-xs text-slate-600 leading-relaxed">
          {siteSettings.announcementText || 'Welcome to LOTTERY7! Live draws are synced across all players.'}
        </p>
      </ModalSheet>
    </>
  );
};

/* Glossy Poker-Chip Number Ball tuned for dark royal navy backdrop */
export const ChipBall: React.FC<{
  value: number | string;
  variant: 'red' | 'green' | 'violet-red' | 'violet-green';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  subLabel?: string;
  onClick?: () => void;
  highlighted?: boolean;
}> = ({ value, variant, size = 'md', subLabel, onClick, highlighted }) => {
  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 text-[12px]'
      : size === 'sm'
      ? 'w-10 h-10 text-[16px]'
      : size === 'lg'
      ? 'w-12 h-12 text-[19px]'
      : 'w-11 h-11 text-[18px]';

  const bgStyle: React.CSSProperties =
    variant === 'red'
      ? { background: 'radial-gradient(circle at 35% 30%, #FF8A8A 0%, #F44336 62%, #B91C1C 100%)' }
      : variant === 'green'
      ? { background: 'radial-gradient(circle at 35% 30%, #7CE7AE 0%, #16B964 62%, #0D8E4A 100%)' }
      : variant === 'violet-red'
      ? { background: 'linear-gradient(135deg, #F44336 50%, #9B51E0 50%)' }
      : { background: 'linear-gradient(135deg, #16B964 50%, #9B51E0 50%)' };

  const textColor =
    variant === 'red' || variant === 'violet-red'
      ? 'text-[#DC2626]'
      : variant === 'green'
      ? 'text-[#059669]'
      : 'text-[#7C3AED]';

  const content = (
    <span
      style={bgStyle}
      className={`relative rounded-full flex items-center justify-center shadow-[0_4px_10px_rgba(0,0,0,0.4)] ${sizeClass} ${
        highlighted ? 'ring-4 ring-[#38BDF8] scale-110' : ''
      } transition-transform`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2px] rounded-full border-2 border-dashed border-white/65"
      />
      <span
        className={`relative z-10 w-[72%] h-[72%] rounded-full bg-gradient-to-b from-white to-[#E2E8F0] flex items-center justify-center font-black font-mono-num leading-none shadow-inner ${textColor}`}
      >
        {value}
      </span>
    </span>
  );

  if (!onClick) {
    return (
      <div className="inline-flex flex-col items-center">
        {content}
        {subLabel && <span className="mt-1 text-[10.5px] font-semibold text-[#9BA8D6]">{subLabel}</span>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex flex-col items-center active:scale-95 transition-transform cursor-pointer"
    >
      {content}
      {subLabel && <span className="mt-1 text-[10.5px] font-semibold text-[#9BA8D6]">{subLabel}</span>}
    </button>
  );
};

/* Realistic 3D Die SVG for K3 Stage & History */
export const K3DiceFace: React.FC<{
  value: number;
  size?: 'xs' | 'md' | 'lg';
  rolling?: boolean;
}> = ({ value, size = 'lg', rolling = false }) => {
  const dim = size === 'xs' ? 'w-5 h-5 rounded-[4px]' : size === 'md' ? 'w-8 h-8 rounded-lg' : 'w-14 h-14 rounded-xl';
  const dotColor = value === 1 || value === 4 ? '#E53935' : '#0F172A';
  const pipPositions: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [[28, 28], [72, 72]],
    3: [[28, 28], [50, 50], [72, 72]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
  };
  const pips = pipPositions[Math.max(1, Math.min(6, Math.round(value)))] || pipPositions[1];
  const r = value === 1 && size === 'lg' ? 12 : 9.5;

  return (
    <div
      className={`${dim} bg-gradient-to-br from-white via-[#F8FAFC] to-[#CBD5E1] border border-white shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_-3px_4px_rgba(0,0,0,0.14)] flex items-center justify-center ${
        rolling ? 'animate-bounce' : ''
      }`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full">
        {pips.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r={r} fill={dotColor} />
        ))}
      </svg>
    </div>
  );
};

/* White + Deep Navy + Crimson Red Betting Slip Modal matching WinGoPage */
export const LotteryBetSlipModal: React.FC<{
  open: boolean;
  title: string;
  selectionLabel: string;
  onClose: () => void;
  onConfirm: (bdtAmount: number, multiplier: number) => void;
}> = ({ open, title, selectionLabel, onClose, onConfirm }) => {
  const [unitBdt, setUnitBdt] = useState<number>(10);
  const [mult, setMult] = useState<number>(1);
  const UNITS = [1, 10, 100, 500];
  const MULTS = [1, 5, 10, 20, 50, 100];
  const totalBdt = unitBdt * mult;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#061852]/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-white border-t-2 border-[#E60012] text-[#061852] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="coral-gradient px-4 py-3 text-center text-white">
          <div className="text-sm font-black">{title}</div>
          <div className="mt-1 inline-block rounded-lg bg-white text-[#E60012] px-3 py-0.5 text-xs font-extrabold shadow-xs">
            Select: {selectionLabel}
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600">Unit (BDT)</span>
            <div className="flex items-center gap-1.5">
              {UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnitBdt(u)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono-num cursor-pointer ${
                    unitBdt === u
                      ? 'coral-gradient text-white shadow-xs'
                      : 'bg-[#F3F6FB] text-[#061852] border border-slate-200'
                  }`}
                >
                  ৳{u}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600">Quantity</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMult((m) => Math.max(1, m - 1))}
                className="w-8 h-8 rounded-lg bg-[#061852] text-white font-black text-base cursor-pointer"
              >
                -
              </button>
              <span className="w-12 text-center py-1 rounded-lg bg-[#F3F6FB] border border-slate-200 text-[#061852] font-mono-num text-sm font-bold">
                {mult}
              </span>
              <button
                type="button"
                onClick={() => setMult((m) => Math.min(100, m + 1))}
                className="w-8 h-8 rounded-lg bg-[#E60012] text-white font-black text-base cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {MULTS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMult(m)}
                className={`py-1.5 rounded-lg text-xs font-bold font-mono-num cursor-pointer ${
                  mult === m
                    ? 'bg-[#16B964] text-white'
                    : 'bg-[#F3F6FB] text-[#061852] border border-slate-200'
                }`}
              >
                X{m}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[#F3F6FB] border border-slate-200 px-3 py-2 flex items-center justify-between text-xs">
            <span className="text-slate-600 font-semibold">Total Stake</span>
            <span className="font-mono-num font-black text-[#E60012]">
              {formatUsdFromBdt(totalBdt)}{' '}
              <span className="text-[11px] font-bold text-slate-500">(৳{totalBdt.toFixed(2)})</span>
            </span>
          </div>

          <div className="grid grid-cols-[1fr_1.6fr] gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 rounded-full bg-slate-100 text-[#061852] text-sm font-bold cursor-pointer hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(totalBdt, mult)}
              className="py-2.5 rounded-full l7-cta-gradient text-white text-sm font-extrabold shadow-sm cursor-pointer"
            >
              Total {formatUsdFromBdt(totalBdt)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
