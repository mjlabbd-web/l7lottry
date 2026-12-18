import React from 'react';

export const L7_LOGO_URL = '/assets/aistudio/images__1___10__adf936d9.jpeg';
export const L7_BANNER_URL = '/assets/aistudio/4d9712936d6998fc6d008ae9a64b7078_23eaad46.jpg';

export const BrandLogo: React.FC<{
  variant?: 'white' | 'red' | 'gold';
  size?: 'sm' | 'md' | 'lg';
}> = ({ variant = 'white', size = 'md' }) => {
  const iconSize =
    size === 'lg' ? 'w-11 h-11 rounded-xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-8 h-8 rounded-lg';
  const textSize =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-[17px]' : 'text-lg';

  const textColor =
    variant === 'red'
      ? 'text-[#188CE8]'
      : variant === 'gold'
      ? 'bg-gradient-to-b from-[#FFF3A1] via-[#FFD13B] to-[#F59E0B] bg-clip-text text-transparent drop-shadow-sm'
      : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]';

  return (
    <span className="inline-flex items-center gap-2">
      <img
        src={L7_LOGO_URL}
        alt="L7 Lottery 7 Logo"
        referrerPolicy="no-referrer"
        className={`${iconSize} object-cover shadow-sm border border-white/25 shrink-0`}
      />
      <span
        className={`font-display font-black italic tracking-tight leading-none ${textSize} ${textColor}`}
      >
        LOTTERY7
      </span>
    </span>
  );
};

export const WinGoBannerArt: React.FC = () => (
  <div className="relative flex items-center justify-end w-24 h-16 shrink-0" aria-hidden="true">
    <span className="wingo-ball wingo-ball-red w-9 h-9 text-sm -mr-2 -mt-4 z-10">9</span>
    <span className="wingo-ball wingo-ball-0 w-10 h-10 text-sm mt-3 z-20">0</span>
    <span className="wingo-ball wingo-ball-green w-8 h-8 text-xs -ml-2 -mt-5 z-10">6</span>
  </div>
);

export const K3BannerArt: React.FC = () => (
  <div className="relative flex items-center justify-end w-24 h-16 shrink-0 gap-1" aria-hidden="true">
    <div className="w-9 h-9 rounded-lg bg-white shadow-md rotate-[-12deg] flex items-center justify-center border border-slate-200">
      <div className="grid grid-cols-2 gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
      </div>
    </div>
    <div className="w-9 h-9 rounded-lg bg-white shadow-md rotate-[14deg] mt-3 flex items-center justify-center border border-slate-200">
      <div className="grid grid-cols-3 gap-0.5">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
        <span className="w-1.5 h-1.5" />
        <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
        <span className="w-1.5 h-1.5" />
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
        <span className="w-1.5 h-1.5" />
        <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
        <span className="w-1.5 h-1.5" />
        <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
      </div>
    </div>
  </div>
);

export const FiveDBannerArt: React.FC = () => (
  <div className="relative flex items-center justify-end w-24 h-16 shrink-0" aria-hidden="true">
    <span className="wingo-ball wingo-ball-green w-9 h-9 text-xs -mr-2 mt-2 z-20">5D</span>
    <span className="wingo-ball wingo-ball-violet w-8 h-8 text-xs -mt-4 z-10">8</span>
    <span className="wingo-ball wingo-ball-red w-7 h-7 text-[11px] -ml-1.5 mt-4 z-10">3</span>
  </div>
);

export const TrxBannerArt: React.FC = () => (
  <div className="relative flex items-center justify-end w-24 h-16 shrink-0" aria-hidden="true">
    <div className="w-11 h-11 rounded-full bg-white/95 shadow-md flex items-center justify-center border-2 border-sky-300 z-20">
      <span className="text-xs font-black text-[#0284C7]">TRX</span>
    </div>
    <span className="wingo-ball wingo-ball-green w-7 h-7 text-[11px] -ml-2 -mt-6 z-10">7</span>
  </div>
);

export const PaymentMethodBadge: React.FC<{ method: 'Nagad' | 'bKash' | 'USDT' | 'E-Wallet' }> = ({
  method,
}) => {
  if (method === 'Nagad') {
    return (
      <img
        src="/assets/icons/pay_nagad.png"
        alt="Nagad"
        draggable={false}
        className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 shadow-sm shrink-0"
      />
    );
  }
  if (method === 'bKash') {
    return (
      <img
        src="/assets/icons/pay_bkash.png"
        alt="bKash"
        draggable={false}
        className="w-10 h-10 rounded-xl object-cover shadow-sm shrink-0"
      />
    );
  }
  if (method === 'USDT') {
    return (
      <img
        src="/assets/icons/pay_usdt.png"
        alt="USDT"
        draggable={false}
        className="w-10 h-10 rounded-full object-cover shadow-sm shrink-0"
      />
    );
  }
  return (
    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FF7043] to-[#F43F5E] flex items-center justify-center text-white font-black text-xs shadow-sm shrink-0">
      EW
    </div>
  );
};

export const AnimeAvatar: React.FC<{ size?: 'md' | 'lg' }> = ({ size = 'md' }) => {
  const dim = size === 'lg' ? 'w-[66px] h-[66px]' : 'w-14 h-14';
  return (
    <div
      className={`${dim} rounded-full overflow-hidden border-2 border-white/85 shadow-md bg-[#0C1338] shrink-0`}
    >
      <img
        src="/assets/icons/acc_avatar.png"
        alt="Profile avatar"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
        draggable={false}
      />
    </div>
  );
};

/* Warm Coral/Red Envelopes Art matching Activity screenshot */
export const GiftsEnvelopeIllustration: React.FC = () => (
  <svg viewBox="0 0 160 100" className="w-full h-28" aria-hidden="true">
    <defs>
      <linearGradient id="giftBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FF7C6E" />
        <stop offset="55%" stopColor="#FFA793" />
        <stop offset="100%" stopColor="#FFD2C4" />
      </linearGradient>
      <linearGradient id="envRed" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FA4854" />
        <stop offset="100%" stopColor="#D71D34" />
      </linearGradient>
    </defs>
    <rect width="160" height="100" fill="url(#giftBg)" />
    <ellipse cx="82" cy="96" rx="54" ry="14" fill="#FFF0EC" opacity="0.55" />
    <g transform="translate(26 22) rotate(-14)">
      <rect width="42" height="58" rx="7" fill="url(#envRed)" stroke="#FF9EA6" strokeWidth="1" />
      <path d="M0 14Q21 26 42 14" fill="none" stroke="#FFD166" strokeWidth="2" />
      <circle cx="21" cy="21" r="6" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1" />
    </g>
    <g transform="translate(66 8) rotate(12)">
      <rect width="54" height="72" rx="9" fill="url(#envRed)" stroke="#FFB3BA" strokeWidth="1.2" />
      <path d="M0 18Q27 34 54 18" fill="none" stroke="#FFD166" strokeWidth="2.4" />
      <circle cx="27" cy="28" r="8.5" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1.5" />
    </g>
    <ellipse cx="42" cy="20" rx="7" ry="4.5" transform="rotate(-20 42 20)" fill="#FBBF24" stroke="#FEF08A" />
    <ellipse cx="36" cy="84" rx="8" ry="5" transform="rotate(15 36 84)" fill="#FBBF24" stroke="#FEF08A" />
    <ellipse cx="132" cy="74" rx="7" ry="4.5" transform="rotate(-25 132 74)" fill="#FBBF24" stroke="#FEF08A" />
  </svg>
);

/* Warm Coral/Peach Attendance Calendar + Yellow Pencil Art matching Activity screenshot */
export const AttendanceCalendarIllustration: React.FC = () => (
  <svg viewBox="0 0 160 100" className="w-full h-28" aria-hidden="true">
    <defs>
      <linearGradient id="attBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FF9F7A" />
        <stop offset="55%" stopColor="#FF7E75" />
        <stop offset="100%" stopColor="#FFE1C2" />
      </linearGradient>
    </defs>
    <rect width="160" height="100" fill="url(#attBg)" />
    <g transform="translate(14 14) rotate(-24)">
      <rect width="26" height="14" rx="2" fill="#FBBF24" stroke="#FEF08A" />
      <text x="13" y="10" textAnchor="middle" fontSize="7" fontWeight="900" fill="#B45309">50</text>
    </g>
    <g transform="translate(116 14) rotate(28)">
      <rect width="28" height="15" rx="2" fill="#FBBF24" stroke="#FEF08A" />
      <text x="14" y="11" textAnchor="middle" fontSize="7" fontWeight="900" fill="#B45309">100</text>
    </g>
    <g transform="translate(12 50) rotate(20)">
      <rect width="26" height="14" rx="2" fill="#FBBF24" stroke="#FEF08A" />
      <text x="13" y="10" textAnchor="middle" fontSize="7" fontWeight="900" fill="#B45309">100</text>
    </g>
    <ellipse cx="44" cy="48" rx="14" ry="8" transform="rotate(-35 44 48)" fill="#4ADE80" />
    <rect x="34" y="66" width="92" height="34" rx="6" fill="#EE534F" />
    <g transform="translate(46 16) rotate(-10)">
      <rect width="58" height="58" rx="8" fill="#FFFFFF" stroke="#E2E8F0" />
      <rect width="58" height="14" rx="6" fill="#E0E7FF" />
      <circle cx="16" cy="4" r="4" fill="none" stroke="#6366F1" strokeWidth="2.2" />
      <circle cx="38" cy="4" r="4" fill="none" stroke="#6366F1" strokeWidth="2.2" />
      <circle cx="16" cy="28" r="3" fill="#CBD5E1" />
      <circle cx="29" cy="28" r="3" fill="#CBD5E1" />
      <circle cx="42" cy="28" r="3" fill="#CBD5E1" />
      <circle cx="16" cy="40" r="3" fill="#CBD5E1" />
      <circle cx="29" cy="40" r="3" fill="#A5B4FC" />
      <circle cx="42" cy="40" r="3" fill="#CBD5E1" />
    </g>
    <g transform="translate(106 24) rotate(28)">
      <rect width="12" height="44" rx="2" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.8" />
      <polygon points="0,44 12,44 6,54" fill="#FDE68A" />
      <polygon points="4,50 8,50 6,54" fill="#1E293B" />
    </g>
    <circle cx="144" cy="64" r="8" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1.5" />
    <circle cx="130" cy="84" r="6" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1.5" />
  </svg>
);
