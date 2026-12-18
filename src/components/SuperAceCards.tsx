import React, { useId } from 'react';
import { SuperAceCell } from '../services/superAceService';

interface SuperAceCardProps {
  cell: SuperAceCell;
  isWinning?: boolean;
}

const MiniSpade: React.FC<{ color?: string; className?: string }> = ({
  color = '#111827',
  className = 'w-2 h-2',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 2 C7.5 8 3 11.5 3 15.5 C3 18.5 5.6 20.5 8.5 20.5 C9.8 20.5 10.9 19.9 11.4 19.1 L10.2 22.5 H13.8 L12.6 19.1 C13.1 19.9 14.2 20.5 15.5 20.5 C18.4 20.5 21 18.5 21 15.5 C21 11.5 16.5 8 12 2 Z"
      fill={color}
    />
  </svg>
);

const CornerIndex: React.FC<{ label: string; color?: string; showMiniSuit?: boolean }> = ({
  label,
  color = '#0F172A',
  showMiniSuit = false,
}) => (
  <div className="absolute top-[2.5px] left-[3.5px] z-10 flex flex-col items-center leading-none select-none pointer-events-none">
    <span
      className="font-serif font-black text-[12px] sm:text-[13px] leading-none"
      style={{
        color,
        textShadow: '0 1px 0 rgba(255,255,255,0.6)',
      }}
    >
      {label}
    </span>
    {showMiniSuit && <MiniSpade color={color} className="w-[7px] h-[7px] mt-[1px]" />}
  </div>
);

export const SuperAceCardTile: React.FC<SuperAceCardProps> = ({ cell, isWinning }) => {
  const { symbol, isGold, isWildFromGold } = cell;
  const uid = useId().replace(/:/g, '');

  // Realistic 3D Milled Gold SCATTER Coin
  if (symbol === 'scatter') {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center select-none transition-transform duration-200 ${
          isWinning ? 'scale-105 z-10' : ''
        }`}
      >
        <div className="relative w-[96%] h-[96%] flex flex-col items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-[#FACC15]/35 blur-[7px]" />
          <svg
            viewBox="0 0 88 88"
            className="relative w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]"
          >
            <defs>
              <radialGradient id={`scFace-${uid}`} cx="36%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFDE0" />
                <stop offset="32%" stopColor="#FDE047" />
                <stop offset="68%" stopColor="#EAB308" />
                <stop offset="92%" stopColor="#B45309" />
                <stop offset="100%" stopColor="#78350F" />
              </radialGradient>
              <linearGradient id={`scRim-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="45%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
              <linearGradient id={`scDollar-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#CA8A04" />
              </linearGradient>
            </defs>
            {/* Radiant outer glint */}
            <circle cx="44" cy="39" r="35" fill="none" stroke="#FEF08A" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="3 3" />
            {/* Milled thick coin edge */}
            <circle cx="44" cy="41" r="31" fill="#78350F" />
            <circle cx="44" cy="38" r="31" fill={`url(#scRim-${uid})`} stroke="#78350F" strokeWidth="1.8" />
            {/* Inner recessed rim */}
            <circle cx="44" cy="38" r="25.5" fill={`url(#scFace-${uid})`} stroke="#FEF9C3" strokeWidth="1.4" />
            <circle cx="44" cy="38" r="22" fill="none" stroke="#92400E" strokeOpacity="0.55" strokeWidth="1.2" />
            {/* Specular arc */}
            <path
              d="M25 27 A23 23 0 0 1 60 22"
              fill="none"
              stroke="rgba(255,255,255,0.68)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Embossed $ drop shadow */}
            <path
              d="M45 18 V59 M53 27 C53 21.5 36 21.5 36 28.5 C36 35.5 53 33.5 53 41.5 C53 49 36 49 36 42"
              fill="none"
              stroke="#78350F"
              strokeWidth="6.2"
              strokeLinecap="round"
              opacity="0.65"
            />
            {/* Embossed white-gold $ */}
            <path
              d="M44 17 V58 M52 26 C52 20.5 35 20.5 35 27.5 C35 34.5 52 32.5 52 40.5 C52 48 35 48 35 41"
              fill="none"
              stroke={`url(#scDollar-${uid})`}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M44 17 V58 M52 26 C52 20.5 35 20.5 35 27.5 C35 34.5 52 32.5 52 40.5 C52 48 35 48 35 41"
              fill="none"
              stroke="#B45309"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </svg>
          {/* Glossy curved SCATTER ribbon */}
          <div className="absolute -bottom-[1px] px-1.5 py-[2px] rounded-md bg-gradient-to-b from-[#EF4444] via-[#B91C1C] to-[#7F1D1D] border-[1.5px] border-[#FEF08A] shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
            <span className="block text-[9px] sm:text-[10px] font-black tracking-[0.06em] text-[#FEF08A] drop-shadow-[0_1px_1px_#000] leading-none">
              SCATTER
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Realistic Foil WILD Joker Crown Card
  if (symbol === 'wild') {
    return (
      <div
        className={`relative w-full h-full rounded-[6px] overflow-hidden border-[2px] border-[#FEF08A] shadow-[inset_0_1px_2px_#fff,0_0_14px_rgba(250,204,21,0.85),0_3px_6px_rgba(0,0,0,0.7)] flex items-center justify-center select-none ${
          isWildFromGold ? 'sa-gold-flip' : ''
        } ${isWinning ? 'ring-2 ring-white scale-[1.04] z-10' : ''}`}
        style={{
          background:
            'linear-gradient(155deg, #FFFCE0 0%, #FDE047 28%, #EAB308 62%, #B45309 100%)',
        }}
      >
        <svg viewBox="0 0 80 96" className="w-full h-full">
          <defs>
            <radialGradient id={`wdBg-${uid}`} cx="50%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#FDE047" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#92400E" stopOpacity="0.55" />
            </radialGradient>
            <linearGradient id={`wdVelvet-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF5252" />
              <stop offset="50%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <linearGradient id={`wdGold-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="80" height="96" fill={`url(#wdBg-${uid})`} />
          {/* Sunburst rays behind crown */}
          <g opacity="0.28" stroke="#FFFFFF" strokeWidth="3">
            <line x1="40" y1="40" x2="40" y2="0" />
            <line x1="40" y1="40" x2="10" y2="4" />
            <line x1="40" y1="40" x2="70" y2="4" />
            <line x1="40" y1="40" x2="0" y2="30" />
            <line x1="40" y1="40" x2="80" y2="30" />
          </g>
          {/* Ornate inner border */}
          <rect x="3.5" y="3.5" width="73" height="89" rx="4" fill="none" stroke="#92400E" strokeWidth="1.4" />
          <rect x="5.5" y="5.5" width="69" height="85" rx="3" fill="none" stroke="#FEF9C3" strokeOpacity="0.7" strokeWidth="0.9" />
          {/* Jester Crown base shadow */}
          <path d="M18 57 L12 24 L30 43 L40 15 L50 43 L68 24 L62 57 Z" fill="#451A03" opacity="0.35" transform="translate(0,2.5)" />
          {/* Gold outer crown */}
          <path
            d="M17 55 L11 23 L30 42 L40 14 L50 42 L69 23 L63 55 Z"
            fill={`url(#wdGold-${uid})`}
            stroke="#78350F"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Crimson velvet inside prongs */}
          <path
            d="M21 53 L16 29 L31 44 L40 21 L49 44 L64 29 L59 53 Z"
            fill={`url(#wdVelvet-${uid})`}
          />
          {/* Glowing golden crown bells */}
          <circle cx="11" cy="21" r="4.6" fill={`url(#wdGold-${uid})`} stroke="#78350F" strokeWidth="1.2" />
          <circle cx="40" cy="12" r="5" fill={`url(#wdGold-${uid})`} stroke="#78350F" strokeWidth="1.2" />
          <circle cx="69" cy="21" r="4.6" fill={`url(#wdGold-${uid})`} stroke="#78350F" strokeWidth="1.2" />
          {/* Jeweled headband */}
          <rect x="16" y="52" width="48" height="8" rx="2.5" fill={`url(#wdGold-${uid})`} stroke="#78350F" strokeWidth="1.3" />
          <circle cx="27" cy="56" r="2.2" fill="#22C55E" />
          <circle cx="40" cy="56" r="2.5" fill="#EF4444" />
          <circle cx="53" cy="56" r="2.2" fill="#3B82F6" />
          {/* Sculpted 3D WILD Banner */}
          <rect x="6" y="65.5" width="68" height="22" rx="5" fill="#450A0A" />
          <rect x="6" y="63.5" width="68" height="22" rx="5" fill={`url(#wdVelvet-${uid})`} stroke="#FEF08A" strokeWidth="2" />
          <text
            x="40"
            y="79.5"
            textAnchor="middle"
            fill="#FEF08A"
            fontSize="15.5"
            fontWeight="900"
            letterSpacing="1"
            style={{ filter: 'drop-shadow(0 1px 1px #450A0A)' }}
          >
            WILD
          </text>
        </svg>
      </div>
    );
  }

  // Physical Casino Card Stock Base (Ivory Linen vs 24K Brushed Gold Foil)
  const cardBgStyle: React.CSSProperties = isGold
    ? {
        background:
          'linear-gradient(155deg, #FFFAD1 0%, #FDE047 26%, #F59E0B 60%, #C27803 100%)',
        boxShadow:
          'inset 0 1px 1px rgba(255,255,255,0.9), inset 0 -2px 3px rgba(120,53,15,0.45), 0 0 11px rgba(250,204,21,0.55), 0 3px 6px rgba(0,0,0,0.65)',
      }
    : {
        background:
          'linear-gradient(160deg, #FFFFFF 0%, #F8FAFC 48%, #E2E8F0 88%, #CBD5E1 100%)',
        boxShadow:
          'inset 0 1.5px 1px rgba(255,255,255,0.95), inset 0 -2px 3px rgba(15,23,42,0.18), 0 3px 5px rgba(0,0,0,0.6)',
      };

  const borderClass = isGold
    ? 'border-[1.8px] border-[#FEF08A]'
    : 'border border-slate-300/95';

  return (
    <div
      className={`relative w-full h-full rounded-[6px] overflow-hidden flex items-center justify-center select-none transition-all duration-200 ${borderClass} ${
        isWinning
          ? 'ring-2 ring-[#FEF08A] shadow-[0_0_20px_rgba(254,240,138,0.98)] scale-[1.04] z-10'
          : ''
      }`}
      style={cardBgStyle}
    >
      {/* Subtle casino linen sheen & metallic specular streak */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: isGold
            ? 'linear-gradient(125deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 28%, transparent 50%, rgba(254,240,138,0.3) 78%, transparent 100%)'
            : 'linear-gradient(128deg, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.12) 32%, transparent 58%)',
        }}
      />

      {/* Inner beveled gold filigree border on Gold Foil cards */}
      {isGold && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2.5px] rounded-[4px] border border-[#92400E]/55"
          />
          <span className="pointer-events-none absolute top-[2px] left-[2px] w-[3px] h-[3px] rounded-full bg-[#FEF9C3] shadow" />
          <span className="pointer-events-none absolute top-[2px] right-[2px] w-[3px] h-[3px] rounded-full bg-[#FEF9C3] shadow" />
          <span className="pointer-events-none absolute bottom-[2px] left-[2px] w-[3px] h-[3px] rounded-full bg-[#FEF9C3] shadow" />
          <span className="pointer-events-none absolute bottom-[2px] right-[2px] w-[3px] h-[3px] rounded-full bg-[#FEF9C3] shadow" />
        </>
      )}

      {/* Win flash overlay */}
      {isWinning && (
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-amber-300/25 via-white/45 to-amber-400/25"
          aria-hidden="true"
        />
      )}

      {/* Realistic Embossed ACE Spade */}
      {symbol === 'A' && (
        <>
          <CornerIndex label="A" color="#0F172A" />
          <svg viewBox="0 0 80 96" className="relative w-[90%] h-[90%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
            <defs>
              <linearGradient id={`aceSpade-${uid}`} x1="0" y1="0" x2="0.4" y2="1">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="38%" stopColor="#0B0F17" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <linearGradient id={`aceRim-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="48%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
            </defs>
            {/* Outer gold bevel shadow */}
            <path
              d="M40 13 C26 30 12 41 12 55 C12 66 21 73 30 73 C34.5 73 37.5 71 39 69 L34 83 H46 L41 69 C42.5 71 45.5 73 50 73 C59 73 68 66 68 55 C68 41 54 30 40 13 Z"
              fill={`url(#aceRim-${uid})`}
              stroke="#78350F"
              strokeWidth="1.2"
            />
            {/* Inner glossy obsidian spade */}
            <path
              d="M40 18 C28.5 32.5 16.5 42.5 16.5 54.5 C16.5 63.5 23.5 69 31 69 C34.5 69 37 67.5 39 65.5 L36.2 79.5 H43.8 L41 65.5 C43 67.5 45.5 69 49 69 C56.5 69 63.5 63.5 63.5 54.5 C63.5 42.5 51.5 32.5 40 18 Z"
              fill={`url(#aceSpade-${uid})`}
            />
            {/* Gloss crescent */}
            <path
              d="M36 27 C29 35 21 43 21 51 C21 54 22 57 24 59 C23.5 55 24.5 50 27 45 C30 39 34 33 38 28 Z"
              fill="#FFFFFF"
              opacity="0.16"
            />
            <text
              x="40"
              y="55.5"
              textAnchor="middle"
              fill={`url(#aceRim-${uid})`}
              fontSize="14.5"
              fontWeight="900"
              letterSpacing="0.8"
              style={{ filter: 'drop-shadow(0 1px 1px #000)' }}
            >
              ACE
            </text>
          </svg>
        </>
      )}

      {/* Realistic Casino King (K) Portrait */}
      {symbol === 'K' && (
        <>
          <CornerIndex label="K" color="#0F172A" />
          <svg viewBox="0 0 80 96" className="relative w-[94%] h-[94%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
            <defs>
              <linearGradient id={`kCrown-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <linearGradient id={`kSkin-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF0E1" />
                <stop offset="65%" stopColor="#F5CBA7" />
                <stop offset="100%" stopColor="#E0A77C" />
              </linearGradient>
              <linearGradient id={`kRobe-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
            </defs>
            {/* Inner playing-card frame */}
            <rect x="6" y="6" width="68" height="84" rx="3" fill="none" stroke="#1E3A8A" strokeOpacity="0.22" strokeWidth="1" />
            {/* Crown */}
            <path
              d="M21 29 L19 10 L31 20 L40 8 L49 20 L61 10 L59 29 Z"
              fill={`url(#kCrown-${uid})`}
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="20" y="27" width="40" height="7" rx="1.5" fill={`url(#kCrown-${uid})`} stroke="#78350F" strokeWidth="1.4" />
            {/* Crown jewels */}
            <circle cx="29" cy="30.5" r="2" fill="#DC2626" />
            <circle cx="40" cy="30.5" r="2.2" fill="#2563EB" />
            <circle cx="51" cy="30.5" r="2" fill="#DC2626" />
            {/* Curly golden hair */}
            <path d="M16 34 C14 44 15 54 19 59 L25 56 L24 34 Z" fill="#D97706" stroke="#451A03" strokeWidth="1.2" />
            <path d="M64 34 C66 44 65 54 61 59 L55 56 L56 34 Z" fill="#D97706" stroke="#451A03" strokeWidth="1.2" />
            {/* Shaded face */}
            <rect x="23.5" y="34" width="33" height="27" rx="9" fill={`url(#kSkin-${uid})`} stroke="#451A03" strokeWidth="1.3" />
            {/* Brows & eyes */}
            <path d="M29 41 Q33 38.5 37 41" fill="none" stroke="#451A03" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M43 41 Q47 38.5 51 41" fill="none" stroke="#451A03" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="33" cy="44" r="1.9" fill="#0F172A" />
            <circle cx="47" cy="44" r="1.9" fill="#0F172A" />
            <circle cx="33.6" cy="43.4" r="0.6" fill="#FFFFFF" />
            <circle cx="47.6" cy="43.4" r="0.6" fill="#FFFFFF" />
            <path d="M40 43.5 L40 51.5 L37.5 52.5" fill="none" stroke="#9A6B4C" strokeWidth="1.4" strokeLinecap="round" />
            {/* Mustache */}
            <path d="M31 55 Q36 52.5 40 55 Q44 52.5 49 55" fill="none" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
            {/* Layered white royal beard */}
            <path
              d="M23 53 C23 70 33 77 40 77 C47 77 57 70 57 53 C52 58 46 57 40 56 C34 57 28 58 23 53 Z"
              fill="#FFFFFF"
              stroke="#475569"
              strokeWidth="1.3"
            />
            <path d="M31 61 C31 67 34 72 37 73 M49 61 C49 67 46 72 43 73" fill="none" stroke="#CBD5E1" strokeWidth="1.1" />
            {/* Royal Mantle & Ermine Collar */}
            <path d="M12 91 L19 71 L61 71 L68 91 Z" fill={`url(#kRobe-${uid})`} stroke="#0F172A" strokeWidth="1.4" />
            <path d="M27 71 L40 90 L53 71 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1" />
            <path d="M21 71 L40 79 L59 71" fill="none" stroke="#FEF08A" strokeWidth="2.6" />
          </svg>
        </>
      )}

      {/* Realistic Casino Queen (Q) Portrait */}
      {symbol === 'Q' && (
        <>
          <CornerIndex label="Q" color="#0F172A" />
          <svg viewBox="0 0 80 96" className="relative w-[94%] h-[94%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
            <defs>
              <linearGradient id={`qVeil-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EF4444" />
                <stop offset="55%" stopColor="#B91C1C" />
                <stop offset="100%" stopColor="#7F1D1D" />
              </linearGradient>
              <linearGradient id={`qSkin-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF5EC" />
                <stop offset="70%" stopColor="#F5D0B5" />
                <stop offset="100%" stopColor="#DFA984" />
              </linearGradient>
            </defs>
            <rect x="6" y="6" width="68" height="84" rx="3" fill="none" stroke="#991B1B" strokeOpacity="0.2" strokeWidth="1" />
            {/* Ruby Crown */}
            <path d="M22 23 L29 12 L40 17 L51 12 L58 23 L55 30 H25 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="1.5" />
            <rect x="23" y="25" width="34" height="5.5" fill="#111827" />
            <circle cx="31" cy="27.7" r="1.6" fill="#EF4444" />
            <circle cx="40" cy="27.7" r="1.9" fill="#FEF08A" />
            <circle cx="49" cy="27.7" r="1.6" fill="#EF4444" />
            {/* Draped Crimson Veil */}
            <path d="M14 91 L21 30 H59 L66 91 Z" fill={`url(#qVeil-${uid})`} stroke="#450A0A" strokeWidth="1.4" />
            {/* Soft Oval Face */}
            <path
              d="M27 31 H53 L52 54 C52 63.5 46 69.5 40 69.5 C34 69.5 28 63.5 28 54 Z"
              fill={`url(#qSkin-${uid})`}
              stroke="#451A03"
              strokeWidth="1.3"
            />
            {/* Rosy cheeks */}
            <ellipse cx="32" cy="52" rx="3.2" ry="1.8" fill="#F87171" opacity="0.28" />
            <ellipse cx="48" cy="52" rx="3.2" ry="1.8" fill="#F87171" opacity="0.28" />
            {/* Eyes & brows */}
            <path d="M30 41 Q34 39 37.5 41" fill="none" stroke="#1E293B" strokeWidth="1.2" />
            <path d="M42.5 41 Q46 39 50 41" fill="none" stroke="#1E293B" strokeWidth="1.2" />
            <circle cx="34" cy="44" r="1.8" fill="#0F172A" />
            <circle cx="46" cy="44" r="1.8" fill="#0F172A" />
            <circle cx="34.5" cy="43.5" r="0.55" fill="#FFFFFF" />
            <circle cx="46.5" cy="43.5" r="0.55" fill="#FFFFFF" />
            <path d="M40 44.5 L39.5 52.5" stroke="#B07D5B" strokeWidth="1.3" />
            {/* Crimson Lips */}
            <path d="M35.5 59 Q40 62.5 44.5 59 Q40 57.5 35.5 59 Z" fill="#DC2626" />
            {/* Royal gown & pearl necklace */}
            <path d="M20 91 L28 69 H52 L60 91 Z" fill="#F8FAFC" stroke="#1E293B" strokeWidth="1.3" />
            <path d="M31 70 L40 85 L49 70" fill="none" stroke="#B91C1C" strokeWidth="2.8" />
            <circle cx="40" cy="76" r="2.8" fill="#FACC15" stroke="#78350F" strokeWidth="0.9" />
          </svg>
        </>
      )}

      {/* Realistic Casino Jack (J) Side Profile */}
      {symbol === 'J' && (
        <>
          <CornerIndex label="J" color="#0F172A" />
          <svg viewBox="0 0 80 96" className="relative w-[94%] h-[94%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">
            <defs>
              <linearGradient id={`jCap-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
              <linearGradient id={`jHair-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="60%" stopColor="#EAB308" />
                <stop offset="100%" stopColor="#A16207" />
              </linearGradient>
              <linearGradient id={`jSkin-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF4EA" />
                <stop offset="100%" stopColor="#E6B28B" />
              </linearGradient>
            </defs>
            <rect x="6" y="6" width="68" height="84" rx="3" fill="none" stroke="#1E3A8A" strokeOpacity="0.2" strokeWidth="1" />
            {/* Velvet Navy Cap */}
            <path d="M21 29 C23 14 49 12 60 22 L56 32 H21 Z" fill={`url(#jCap-${uid})`} stroke="#0F172A" strokeWidth="1.4" />
            <rect x="19" y="29" width="40" height="6.5" rx="2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.3" />
            <path d="M21 31 H57" stroke="#FACC15" strokeWidth="1.2" />
            {/* Golden Shaded Curls */}
            <path
              d="M46 35 C56 36 59 44 55 51 C59 56 56 64 47 65 L43 35 Z"
              fill={`url(#jHair-${uid})`}
              stroke="#78350F"
              strokeWidth="1.3"
            />
            <path d="M49 42 C53 44 53 48 49 50 M49 53 C53 55 53 59 48 61" fill="none" stroke="#92400E" strokeWidth="1.1" />
            {/* Profile Face */}
            <path
              d="M27.5 35.5 H46.5 V65 H32 C28 60.5 27.5 54 25.5 51.5 L20.5 49 L26.5 44 Z"
              fill={`url(#jSkin-${uid})`}
              stroke="#451A03"
              strokeWidth="1.3"
            />
            <circle cx="33" cy="44.5" r="1.8" fill="#0F172A" />
            <circle cx="33.5" cy="44" r="0.55" fill="#FFFFFF" />
            <path d="M28.5 41 L35.5 41.5" stroke="#78350F" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M27.5 56 Q31 58 34 56" fill="none" stroke="#B45309" strokeWidth="1.2" />
            {/* Royal Tunic */}
            <path d="M16 91 L25 65 H57 L66 91 Z" fill="#F1F5F9" stroke="#1E293B" strokeWidth="1.4" />
            <path d="M25 65 L37 88 L49 65 Z" fill={`url(#jCap-${uid})`} />
            <path d="M35 65 L37 88 L41 88 L47 65" fill="none" stroke="#DC2626" strokeWidth="2.5" />
          </svg>
        </>
      )}

      {/* Glossy 3D Embossed Spade */}
      {symbol === 'spade' && (
        <svg viewBox="0 0 80 94" className="relative w-[70%] h-[70%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
          <defs>
            <linearGradient id={`spG-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="42%" stopColor="#111827" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
          </defs>
          <path
            d="M40 14 C26 31 12 42 12 55 C12 66 21 72 30.5 72 C34.5 72 37.5 70 39 67.5 L34.5 82 H45.5 L41 67.5 C42.5 70 45.5 72 49.5 72 C59 72 68 66 68 55 C68 42 54 31 40 14 Z"
            fill={`url(#spG-${uid})`}
          />
          <path
            d="M36 25 C28 34 19 43 19 52 C19 55 20 57 22 59 C22 54 24 47 28 41 C31 36 34 31 38 26 Z"
            fill="#FFFFFF"
            opacity="0.22"
          />
        </svg>
      )}

      {/* Glossy 3D Embossed Heart */}
      {symbol === 'heart' && (
        <svg viewBox="0 0 80 94" className="relative w-[70%] h-[70%] drop-shadow-[0_2px_3px_rgba(127,29,29,0.45)]">
          <defs>
            <linearGradient id={`htG-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#FF5252" />
              <stop offset="45%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
          </defs>
          <path
            d="M40 77 C40 77 12 56 12 36 C12 24 21 17 30 17 C35 17 38.5 20 40 24.5 C41.5 20 45 17 50 17 C59 17 68 24 68 36 C68 56 40 77 40 77 Z"
            fill={`url(#htG-${uid})`}
          />
          <ellipse cx="26" cy="31" rx="7" ry="4.5" transform="rotate(-28 26 31)" fill="#FFFFFF" opacity="0.34" />
        </svg>
      )}

      {/* Glossy 3D Faceted Diamond */}
      {symbol === 'diamond' && (
        <svg viewBox="0 0 80 94" className="relative w-[68%] h-[68%] drop-shadow-[0_2px_3px_rgba(127,29,29,0.45)]">
          <defs>
            <linearGradient id={`dmG-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#FF5252" />
              <stop offset="50%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
          </defs>
          <path d="M40 12 L66 47 L40 82 L14 47 Z" fill={`url(#dmG-${uid})`} />
          <path d="M40 12 L40 47 L14 47 Z" fill="#FFFFFF" opacity="0.24" />
          <path d="M40 47 L66 47 L40 82 Z" fill="#000000" opacity="0.14" />
        </svg>
      )}

      {/* Glossy 3D Royal Blue Club */}
      {symbol === 'club' && (
        <svg viewBox="0 0 80 94" className="relative w-[70%] h-[70%] drop-shadow-[0_2px_3px_rgba(30,58,138,0.45)]">
          <defs>
            <linearGradient id={`clG-${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="42%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
          </defs>
          <path
            d="M40 15 C31 15 25 22 25 30 C25 34.5 27 38.5 30 40.5 C21 39.5 13 46 13 55 C13 63.5 20.5 70 29 70 C34 70 37.5 67 39 63.5 L34.5 81 H45.5 L41 63.5 C42.5 67 46 70 51 70 C59.5 70 67 63.5 67 55 C67 46 59 39.5 50 40.5 C53 38.5 55 34.5 55 30 C55 22 49 15 40 15 Z"
            fill={`url(#clG-${uid})`}
          />
          <circle cx="34.5" cy="25" r="4.5" fill="#FFFFFF" opacity="0.28" />
          <circle cx="24" cy="49" r="3.8" fill="#FFFFFF" opacity="0.2" />
        </svg>
      )}
    </div>
  );
};
