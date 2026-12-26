import React, { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/apiClient';

interface LiveWinItem {
  id: string;
  user: string;
  amount: number;
  game: string;
}

interface TopPlayerItem {
  user: string;
  amount: number;
}

const GAME_THUMBS: Record<string, { src: string; alt: string }> = {
  arbet: { src: '/assets/games/sports_arbet.png', alt: 'ARBET' },
  wingo: { src: '/assets/games/lottery_icon_wingo.png', alt: 'WinGo' },
  k3: { src: '/assets/games/lottery_icon_k3.png', alt: 'K3' },
  '5d': { src: '/assets/games/lottery_icon_5d.png', alt: '5D Win' },
  trx: { src: '/assets/games/lottery_icon_trx.png', alt: 'TRX Win' },
  slot: { src: '/assets/games/slots_super_ace.png', alt: 'Super Ace' },
  crash: {
    src: '/assets/aistudio/file_0000000081cc8208969eed376b703239_b36c89b1.png',
    alt: 'L7 Crash',
  },
};

const SEED_WINS: LiveWinItem[] = [
  { id: 'w-1', user: 'Mem***FOP', amount: 324.0, game: 'arbet' },
  { id: 'w-2', user: 'Mem***YWC', amount: 180.0, game: 'arbet' },
  { id: 'w-3', user: 'Mem***XPN', amount: 72.51, game: 'arbet' },
  { id: 'w-4', user: 'Mem***MII', amount: 39.2, game: 'wingo' },
  { id: 'w-5', user: 'Mem***LEW', amount: 31.36, game: 'wingo' },
  { id: 'w-6', user: 'Mem***RKP', amount: 490.0, game: 'slot' },
  { id: 'w-7', user: 'Mem***SJV', amount: 145.6, game: 'k3' },
  { id: 'w-8', user: 'Mem***HQA', amount: 215.4, game: 'crash' },
];

const SEED_TOP_PLAYERS: TopPlayerItem[] = [
  { user: 'ADI***SAN', amount: 170187682.0 },
  { user: 'LEL***VAI', amount: 2745960.0 },
  { user: 'R***AMA', amount: 529788.0 },
  { user: 'Rab***Vai', amount: 392000.0 },
  { user: 'MR ***OSS', amount: 352408.0 },
  { user: 'MX***D1', amount: 326447.8 },
  { user: 'Mem***XHD', amount: 266266.52 },
];

const AVATAR_SRC = '/assets/icons/acc_avatar.png';

const CrownSvg: React.FC<{ variant: 'gold' | 'silver' | 'bronze' }> = ({ variant }) => {
  const fill =
    variant === 'gold'
      ? 'url(#crownGold)'
      : variant === 'silver'
        ? 'url(#crownSilver)'
        : 'url(#crownBronze)';
  const gem = variant === 'gold' ? '#FF3B30' : variant === 'silver' ? '#7C3AED' : '#10B981';

  return (
    <svg
      viewBox="0 0 64 42"
      className="w-11 h-7 drop-shadow-[0_3px_5px_rgba(0,0,0,0.28)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="crownGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE566" />
          <stop offset="60%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="crownSilver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E0E7FF" />
          <stop offset="100%" stopColor="#A5B4FC" />
        </linearGradient>
        <linearGradient id="crownBronze" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <path
        d="M6 34 L4 12 L20 22 L32 6 L44 22 L60 12 L58 34 Z"
        fill={fill}
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="6" y="33" width="52" height="5" rx="2.5" fill={fill} opacity="0.92" />
      <circle cx="32" cy="24" r="3.4" fill={gem} />
    </svg>
  );
};

function fmtAmount(n: number): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const HomeLiveBoards: React.FC = () => {
  const [liveWins, setLiveWins] = useState<LiveWinItem[]>([]);
  const [liveTop, setLiveTop] = useState<TopPlayerItem[]>([]);
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiRequest<{
          wins?: LiveWinItem[];
          topPlayers?: TopPlayerItem[];
        }>('/api/live-wins');
        if (!active || !res.ok) return;
        if (Array.isArray(res.wins)) setLiveWins(res.wins);
        if (Array.isArray(res.topPlayers)) setLiveTop(res.topPlayers);
      } catch {
        // silent fallback to showcase seed entries
      }
    };
    void load();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(poll);
    };
  }, []);

  const mergedWins = useMemo(() => {
    const out: LiveWinItem[] = [...liveWins];
    for (const item of SEED_WINS) {
      if (out.length >= 8) break;
      out.push(item);
    }
    return out;
  }, [liveWins]);

  const mergedTop = useMemo(() => {
    const out: TopPlayerItem[] = [...liveTop];
    for (const item of SEED_TOP_PLAYERS) {
      if (out.length >= 7) break;
      out.push(item);
    }
    return out.slice(0, 7);
  }, [liveTop]);

  useEffect(() => {
    if (mergedWins.length <= 5) return;
    const timer = window.setInterval(() => {
      setScrollOffset((prev) => (prev + 1) % mergedWins.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [mergedWins.length]);

  const visibleWins = useMemo(() => {
    const list: LiveWinItem[] = [];
    for (let i = 0; i < Math.min(5, mergedWins.length); i++) {
      list.push(mergedWins[(scrollOffset + i) % mergedWins.length]);
    }
    return list;
  }, [mergedWins, scrollOffset]);

  const first = mergedTop[0];
  const second = mergedTop[1];
  const third = mergedTop[2];
  const rest = mergedTop.slice(3, 7);

  return (
    <div className="space-y-4 pt-2">
      {/* Winning Information Section */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 px-0.5">
          <span className="w-1.5 h-4 rounded-full bg-[#E60012]" aria-hidden="true" />
          <h2 className="text-[17px] font-extrabold text-[#061852] tracking-tight">
            Winning information
          </h2>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 text-[#0B1F5C] shadow-sm overflow-hidden divide-y divide-slate-100">
          {visibleWins.map((row, idx) => {
            const thumb = GAME_THUMBS[row.game] || GAME_THUMBS.wingo;
            return (
              <div
                key={`${row.id}-${idx}`}
                className="px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-[#F3F6FB] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-[46px] h-[46px] rounded-xl overflow-hidden bg-[#F3F6FB] shrink-0 shadow-xs border border-slate-200">
                    <img
                      src={thumb.src}
                      alt={thumb.alt}
                      draggable={false}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-medium text-slate-500 leading-snug">
                      User
                    </div>
                    <div className="text-[12.5px] font-medium text-slate-500 leading-snug mt-0.5">
                      Winning amount
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[14px] font-bold text-[#061852] leading-snug">
                    {row.user}
                  </div>
                  <div className="text-[14.5px] font-extrabold font-mono-num text-[#059669] leading-snug mt-0.5">
                    ৳{fmtAmount(row.amount)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Today's Earnings Chart / Top Players Podium */}
      <section className="space-y-3 pt-1">
        <div className="flex items-center gap-2 px-0.5">
          <span className="w-1.5 h-4 rounded-full bg-[#061852]" aria-hidden="true" />
          <h2 className="text-[17px] font-extrabold text-[#061852] tracking-tight">
            Today&apos;s earnings chart
          </h2>
        </div>

        {/* Crisp White + Navy + Red Podium Container */}
        <div className="rounded-2xl bg-white border border-slate-200 pt-12 pb-3 px-2.5 shadow-sm space-y-2.5">
          {/* Top 3 Podium */}
          <div className="grid grid-cols-3 items-end gap-1.5 pt-2">
            {/* NO2 Left (Deep Royal Navy) */}
            <div className="relative flex flex-col items-center">
              <div className="relative -mb-6 z-10 flex flex-col items-center">
                <div className="absolute -top-5 -left-2 -rotate-18">
                  <CrownSvg variant="silver" />
                </div>
                <img
                  src={AVATAR_SRC}
                  alt="Rank 2"
                  className="w-[62px] h-[62px] rounded-full object-cover border-[3px] border-[#0B3FB8] shadow-md bg-white"
                />
                <span className="-mt-2.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#0B3FB8] to-[#061852] text-white text-[10.5px] font-black shadow-xs tracking-wide">
                  NO2
                </span>
              </div>
              <div className="w-full h-[108px] rounded-t-xl bg-gradient-to-b from-[#0E38A8] to-[#061852] pt-9 pb-3 px-1.5 flex flex-col items-center justify-between text-center shadow-md">
                <span className="text-[11.5px] font-bold text-white truncate w-full">
                  {second.user}
                </span>
                <span className="inline-flex items-center justify-center w-full rounded-full bg-white/15 border border-white/20 px-1.5 py-1 text-[10.5px] font-extrabold font-mono-num text-white truncate">
                  ৳{fmtAmount(second.amount)}
                </span>
              </div>
            </div>

            {/* NO1 Center (Signature Crimson Red & Gold) */}
            <div className="relative flex flex-col items-center z-10">
              <div className="relative -mb-6 z-20 flex flex-col items-center">
                <div className="absolute -top-6 -left-2.5 -rotate-18">
                  <CrownSvg variant="gold" />
                </div>
                <img
                  src={AVATAR_SRC}
                  alt="Rank 1"
                  className="w-[70px] h-[70px] rounded-full object-cover border-[3px] border-[#FFD13B] shadow-lg bg-white"
                />
                <span className="-mt-2.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#FEF08A] via-[#FACC15] to-[#F59E0B] text-[#451A03] text-[11px] font-black shadow-sm tracking-wide">
                  NO1
                </span>
              </div>
              <div className="w-full h-[132px] rounded-t-xl bg-gradient-to-b from-[#FF2A3D] via-[#E60012] to-[#9B0B22] pt-10 pb-3.5 px-1.5 flex flex-col items-center justify-between text-center shadow-[0_8px_22px_rgba(230,0,18,0.28)]">
                <span className="text-[12px] font-extrabold text-[#FFE57F] truncate w-full">
                  {first.user}
                </span>
                <span className="inline-flex items-center justify-center w-full rounded-full bg-black/20 border border-white/25 px-1.5 py-1 text-[10.5px] font-extrabold font-mono-num text-white truncate">
                  ৳{fmtAmount(first.amount)}
                </span>
              </div>
            </div>

            {/* NO3 Right (Warm Bronze Orange) */}
            <div className="relative flex flex-col items-center">
              <div className="relative -mb-6 z-10 flex flex-col items-center">
                <div className="absolute -top-5 -left-2 -rotate-18">
                  <CrownSvg variant="bronze" />
                </div>
                <img
                  src={AVATAR_SRC}
                  alt="Rank 3"
                  className="w-[62px] h-[62px] rounded-full object-cover border-[3px] border-[#FB923C] shadow-md bg-white"
                />
                <span className="-mt-2.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FDE68A] via-[#FDBA74] to-[#F97316] text-[#431407] text-[10.5px] font-black shadow-xs tracking-wide">
                  NO3
                </span>
              </div>
              <div className="w-full h-[108px] rounded-t-xl bg-gradient-to-b from-[#F59E0B] to-[#C2410C] pt-9 pb-3 px-1.5 flex flex-col items-center justify-between text-center shadow-md">
                <span className="text-[11.5px] font-bold text-white truncate w-full">
                  {third.user}
                </span>
                <span className="inline-flex items-center justify-center w-full rounded-full bg-black/15 border border-white/25 px-1.5 py-1 text-[10.5px] font-extrabold font-mono-num text-white truncate">
                  ৳{fmtAmount(third.amount)}
                </span>
              </div>
            </div>
          </div>

          {/* Ranks 4 - 7 */}
          <div className="space-y-2 pt-1.5">
            {rest.map((player, index) => {
              const rank = index + 4;
              return (
                <div
                  key={`${player.user}-${rank}`}
                  className="rounded-xl bg-[#F3F6FB] border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-center text-[16px] font-extrabold text-[#061852] font-mono-num shrink-0">
                      {rank}
                    </span>
                    <img
                      src={AVATAR_SRC}
                      alt={`Rank ${rank}`}
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-300 bg-white"
                    />
                    <span className="text-[13.5px] font-bold text-[#0B1F5C] truncate">
                      {player.user}
                    </span>
                  </div>

                  <span className="rounded-full bg-[#059669] px-3.5 py-1.5 text-[13px] font-extrabold font-mono-num text-white shadow-xs shrink-0">
                    ৳{fmtAmount(player.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
