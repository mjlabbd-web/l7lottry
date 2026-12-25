import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { WinGoResult } from '../types/platform';

interface WinGoResultPopupProps {
  open: boolean;
  won: boolean;
  payout: number;
  staked?: number;
  fee?: number;
  modeLabel: string;
  result: WinGoResult | null;
  onClose: () => void;
}

export const WinGoResultPopup: React.FC<WinGoResultPopupProps> = ({
  open,
  won,
  payout,
  fee = 0,
  modeLabel,
  result,
  onClose,
}) => {
  const [autoClose, setAutoClose] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(3);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(3);
    setAutoClose(true);
  }, [open, result?.period]);

  useEffect(() => {
    if (!open || !autoClose) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setTimeout(() => onCloseRef.current(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [open, autoClose]);

  if (!open || !result) return null;

  const primaryColor = result.colors[0] || 'green';
  const colorLabel =
    result.number === 0
      ? 'Red Violet'
      : result.number === 5
      ? 'Green Violet'
      : primaryColor === 'green'
      ? 'Green'
      : primaryColor === 'violet'
      ? 'Violet'
      : 'Red';

  const getBadgeStyle = () => {
    if (result.number === 0) {
      return 'bg-gradient-to-br from-[#F64444] to-[#9B51E0] text-white border border-white/25';
    }
    if (result.number === 5) {
      return 'bg-gradient-to-br from-[#16B964] to-[#9B51E0] text-white border border-white/25';
    }
    if (primaryColor === 'green') {
      return 'bg-[#1DB954] text-white border border-white/25';
    }
    if (primaryColor === 'violet') {
      return 'bg-[#8E44AD] text-white border border-white/25';
    }
    return won
      ? 'bg-[#EF4444] text-white border border-white/40 shadow-sm'
      : 'bg-[#EE463E] text-white border border-white/25';
  };

  const formattedPayout = payout.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const badgeClass = getBadgeStyle();

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[2px] px-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[305px] pt-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Confetti specks matching Win screenshot */}
        {won && (
          <div className="pointer-events-none absolute inset-0 -m-6 overflow-visible" aria-hidden="true">
            <span className="absolute top-6 left-2 w-2.5 h-2.5 rotate-12 bg-[#FACC15] rounded-[2px]" />
            <span className="absolute top-14 right-3 w-3 h-1.5 -rotate-12 bg-[#22C55E] rounded-[2px]" />
            <span className="absolute top-28 right-4 w-2 h-2 rounded-full bg-[#38BDF8]" />
            <span className="absolute top-36 left-1 w-2.5 h-1.5 rotate-45 bg-[#FB7185] rounded-[2px]" />
            <span className="absolute top-48 right-1 w-2 h-2 rotate-12 bg-[#C084FC] rounded-[2px]" />
            <span className="absolute bottom-24 left-3 w-2.5 h-1.5 -rotate-45 bg-[#FDE047] rounded-[2px]" />
            <span className="absolute bottom-20 right-2 w-2 h-2 rounded-full bg-[#34D399]" />
          </div>
        )}

        {/* Top Winged Medallion + Notched Curved Ribbon matching screenshots */}
        <div className="relative z-20 flex justify-center -mb-[52px] pointer-events-none">
          <svg
            viewBox="0 0 320 128"
            className="w-[272px] h-[108px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.22)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="wingRibbonWin" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#E48B32" />
                <stop offset="25%" stopColor="#FFC859" />
                <stop offset="50%" stopColor="#FFE49C" />
                <stop offset="75%" stopColor="#FFC859" />
                <stop offset="100%" stopColor="#E48B32" />
              </linearGradient>
              <linearGradient id="wingRibbonLose" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#9AB2DC" />
                <stop offset="25%" stopColor="#C9D9F2" />
                <stop offset="50%" stopColor="#EBF2FC" />
                <stop offset="75%" stopColor="#C9D9F2" />
                <stop offset="100%" stopColor="#9AB2DC" />
              </linearGradient>
              <linearGradient id="coinOuterWin" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFE38A" />
                <stop offset="100%" stopColor="#F5A623" />
              </linearGradient>
              <linearGradient id="coinOuterLose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D7E4F8" />
                <stop offset="100%" stopColor="#9CB4DE" />
              </linearGradient>
              <linearGradient id="coinInnerWin" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFB92D" />
                <stop offset="100%" stopColor="#F3921B" />
              </linearGradient>
              <linearGradient id="coinInnerLose" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#B8CCEC" />
                <stop offset="100%" stopColor="#8CA7D6" />
              </linearGradient>
            </defs>

            {/* Left & Right Swallow-Tail Ribbon Fold */}
            <path
              d="M28 74 L68 62 L76 92 L24 104 L40 88 Z"
              fill={won ? '#C86D1B' : '#7E98C6'}
            />
            <path
              d="M292 74 L252 62 L244 92 L296 104 L280 88 Z"
              fill={won ? '#C86D1B' : '#7E98C6'}
            />

            {/* Main Curved Banner Ribbon */}
            <path
              d="M40 62 C88 46, 232 46, 280 62 L274 96 C230 82, 90 82, 46 96 Z"
              fill={won ? 'url(#wingRibbonWin)' : 'url(#wingRibbonLose)'}
              stroke={won ? '#FFEAA7' : '#FFFFFF'}
              strokeWidth="1.5"
            />

            {/* Left 3-Feather Wing */}
            <path
              d="M118 46 C94 40, 74 26, 70 10 C86 18, 102 22, 122 25 Z"
              fill={won ? '#FFF3D1' : '#EFF5FF'}
              stroke={won ? '#FDE6A8' : '#FFFFFF'}
              strokeWidth="1"
            />
            <path
              d="M118 58 C92 54, 72 44, 64 28 C82 34, 98 37, 120 40 Z"
              fill={won ? '#FFE29E' : '#DCE7F8'}
            />
            <path
              d="M120 70 C96 68, 78 60, 72 46 C88 50, 102 52, 122 54 Z"
              fill={won ? '#FFD275' : '#C9D9F2'}
            />

            {/* Right 3-Feather Wing */}
            <path
              d="M202 46 C226 40, 246 26, 250 10 C234 18, 218 22, 198 25 Z"
              fill={won ? '#FFF3D1' : '#EFF5FF'}
              stroke={won ? '#FDE6A8' : '#FFFFFF'}
              strokeWidth="1"
            />
            <path
              d="M202 58 C228 54, 248 44, 256 28 C238 34, 222 37, 200 40 Z"
              fill={won ? '#FFE29E' : '#DCE7F8'}
            />
            <path
              d="M200 70 C224 68, 242 60, 248 46 C232 50, 218 52, 198 54 Z"
              fill={won ? '#FFD275' : '#C9D9F2'}
            />

            {/* Center Medallion Circle */}
            <circle
              cx="160"
              cy="54"
              r="42"
              fill={won ? 'url(#coinOuterWin)' : 'url(#coinOuterLose)'}
              stroke={won ? '#FFF8DC' : '#F4F8FF'}
              strokeWidth="3.5"
            />
            <circle
              cx="160"
              cy="54"
              r="33"
              fill={won ? 'url(#coinInnerWin)' : 'url(#coinInnerLose)'}
              stroke={won ? '#FFE7A1' : '#E2ECFC'}
              strokeWidth="2"
            />

            {/* Upright White Rocket with Lightning Bolt Emblem */}
            <g transform="translate(160 54)">
              {/* Rocket fins */}
              <path d="M-12 6 L-20 17 L-11 16 Z" fill="#FFFFFF" />
              <path d="M12 6 L20 17 L11 16 Z" fill="#FFFFFF" />
              {/* Rocket body */}
              <path
                d="M0 -24 C9 -15, 13 -3, 12 13 L-12 13 C-13 -3, -9 -15, 0 -24 Z"
                fill="#FFFFFF"
              />
              {/* Rocket bottom flame */}
              <path d="M-5 15 L0 24 L5 15 Z" fill="#FFFFFF" opacity="0.92" />
              {/* Lightning Bolt inside Circle */}
              <circle cx="0" cy="-2" r="7.5" fill={won ? '#F59E0B' : '#96AFDC'} />
              <path
                d="M1.5 -6.5 L-3.2 -0.5 H0.2 L-1.5 4.8 L3.5 -1.4 H0 Z"
                fill="#FFFFFF"
              />
            </g>
          </svg>
        </div>

        {/* Main Ticket Card */}
        <div
          className={`relative z-10 rounded-[26px] px-4 pt-12 pb-5 text-center shadow-2xl border ${
            won
              ? 'bg-gradient-to-b from-[#FF845B] via-[#FA6647] to-[#F34D38] border-white/25 text-white'
              : 'bg-gradient-to-b from-[#DCE6F7] via-[#CEDCF2] to-[#BCCEEB] border-white/80 text-[#5F6F8C]'
          }`}
        >
          <h2
            className={`text-[24px] font-extrabold tracking-tight ${
              won ? 'text-white drop-shadow-xs' : 'text-[#5F6F8C]'
            }`}
          >
            {won ? 'Congratulations' : 'Sorry'}
          </h2>

          {/* Lottery results row */}
          <div className="mt-3.5 flex items-center justify-center gap-1.5 text-[11px] font-medium">
            <span className={won ? 'text-white/95 mr-0.5' : 'text-[#62728F] mr-0.5'}>
              Lottery results
            </span>
            <span className={`px-2 py-0.5 rounded-[5px] font-semibold ${badgeClass}`}>{colorLabel}</span>
            <span
              className={`w-[22px] h-[22px] rounded-full flex items-center justify-center font-semibold ${badgeClass}`}
            >
              {result.number}
            </span>
            <span className={`px-2 py-0.5 rounded-[5px] font-semibold ${badgeClass}`}>{result.size}</span>
          </div>

          {/* Printer Slot + White Trapezoid Slip */}
          <div className="mt-4 relative flex flex-col items-center">
            <div
              className={`w-[92%] h-3.5 rounded-full shadow-inner ${
                won ? 'bg-[#A62816]' : 'bg-[#869FCC]'
              }`}
            />
            <div
              className={`w-[86%] -mt-1.5 rounded-b-lg px-3 pt-4 pb-4 shadow-[0_10px_20px_rgba(0,0,0,0.18)] text-center ${
                won
                  ? 'bg-gradient-to-b from-[#FAD9D0] via-white to-[#FFFFFF]'
                  : 'bg-gradient-to-b from-[#DCE5F5] via-white to-[#FFFFFF]'
              }`}
              style={{
                clipPath: 'polygon(4.5% 0%, 95.5% 0%, 100% 100%, 0% 100%)',
              }}
            >
              {won ? (
                <>
                  <div className="text-[12.5px] font-bold text-[#F5513D] leading-tight">Bonus</div>
                  <div
                    className="text-[26px] font-extrabold mt-0.5 text-[#F5513D] leading-[1.15] tracking-[-0.015em]"
                    style={{ fontFamily: '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif' }}
                  >
                    ৳{formattedPayout}
                  </div>
                  {fee > 0 && (
                    <div className="text-[10px] font-semibold text-[#A16207] mt-0.5">
                      After 2% charge (-৳{fee.toFixed(2)})
                    </div>
                  )}
                </>
              ) : (
                <div
                  className="text-[25px] font-bold text-[#617191] py-1 leading-tight tracking-[-0.01em]"
                  style={{ fontFamily: '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif' }}
                >
                  Lose
                </div>
              )}

              <div className="text-[11px] font-normal text-[#6C778B] mt-1.5 leading-[1.35]">
                Period: {modeLabel}
                <br />
                {result.period}
              </div>
            </div>
          </div>

          {/* 3 seconds auto close */}
          <button
            type="button"
            onClick={() => setAutoClose((v) => !v)}
            className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer"
          >
            <span
              className={`w-4 h-4 rounded-full border border-white flex items-center justify-center ${
                autoClose
                  ? won
                    ? 'bg-white text-[#F34D38]'
                    : 'bg-white text-[#8EA6CF]'
                  : 'bg-transparent text-transparent'
              }`}
            >
              <Check className="w-3 h-3 stroke-[3]" />
            </span>
            <span>
              {autoClose ? `${secondsLeft} seconds auto close` : 'Auto close paused'}
            </span>
          </button>
        </div>

        {/* Bottom Circular X Close Button */}
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close result popup"
            className="w-9 h-9 rounded-full border-2 border-white/95 text-white flex items-center justify-center hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
